use noryth_core::{NorythError, NorythResult};
use noryth_filesystem::WorkspaceFs;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use uuid::Uuid;

const DEFAULT_BLOCKED_SEGMENTS: &[&str] = &[".env", ".ssh", ".git/config", "id_rsa", "id_ed25519"];
const DEFAULT_BLOCKED_EXTENSIONS: &[&str] = &[".pem", ".key", ".p12", ".pfx"];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CapabilityPolicy {
    pub allow_workspace_read: bool,
    pub allow_workspace_search: bool,
    pub require_approval_for_edits: bool,
    pub require_approval_for_commands: bool,
}

impl Default for CapabilityPolicy {
    fn default() -> Self {
        Self {
            allow_workspace_read: true,
            allow_workspace_search: true,
            require_approval_for_edits: true,
            require_approval_for_commands: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "tool", rename_all = "camelCase")]
pub enum AgentToolRequest {
    ReadFile {
        #[serde(rename = "relativePath")]
        relative_path: String,
    },
    ListFiles {
        #[serde(rename = "maxDepth")]
        max_depth: Option<usize>,
    },
    SearchText {
        query: String,
        #[serde(rename = "caseSensitive")]
        case_sensitive: bool,
    },
    ProposeEdit {
        #[serde(rename = "relativePath")]
        relative_path: String,
        #[serde(rename = "newContent")]
        new_content: String,
        summary: String,
    },
    RunCommand {
        command: String,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum PendingActionStatus {
    Pending,
    Approved,
    Rejected,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum PendingActionPayload {
    EditProposal {
        #[serde(rename = "relativePath")]
        relative_path: String,
        #[serde(rename = "originalContent")]
        original_content: String,
        #[serde(rename = "proposedContent")]
        proposed_content: String,
        summary: String,
    },
    CommandExecution {
        command: String,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PendingAgentAction {
    pub id: String,
    pub status: PendingActionStatus,
    pub created_at_ms: u64,
    pub payload: PendingActionPayload,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum AuditOutcome {
    Allowed,
    Blocked,
    PendingApproval,
    Approved,
    Rejected,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentAuditEntry {
    pub id: String,
    pub timestamp_ms: u64,
    pub tool: String,
    pub outcome: AuditOutcome,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum AgentToolExecutionResult {
    Completed { output: serde_json::Value },
    RequiresApproval { action: PendingAgentAction },
}

/// Capability-gated agent tool sandbox with secret-path protection, bound approvals, and audit log.
pub struct AgentSandbox {
    policy: CapabilityPolicy,
    pending: Mutex<HashMap<String, PendingAgentAction>>,
    audit: Mutex<Vec<AgentAuditEntry>>,
}

impl Default for AgentSandbox {
    fn default() -> Self {
        Self::new(CapabilityPolicy::default())
    }
}

impl AgentSandbox {
    pub fn new(policy: CapabilityPolicy) -> Self {
        Self {
            policy,
            pending: Mutex::new(HashMap::new()),
            audit: Mutex::new(Vec::new()),
        }
    }

    pub fn execute_tool(
        &self,
        ws: &WorkspaceFs,
        request: AgentToolRequest,
    ) -> NorythResult<AgentToolExecutionResult> {
        match request {
            AgentToolRequest::ReadFile { relative_path } => {
                if !self.policy.allow_workspace_read {
                    self.record_audit("readFile", AuditOutcome::Blocked, &relative_path);
                    return Err(NorythError::PermissionDenied(
                        "workspace read capability is disabled".to_string(),
                    ));
                }
                if is_sensitive_path(&relative_path) {
                    self.record_audit("readFile", AuditOutcome::Blocked, &relative_path);
                    return Err(NorythError::PermissionDenied(format!(
                        "access to sensitive file blocked by agent policy: {relative_path}"
                    )));
                }
                let doc = ws.read_file(&relative_path)?;
                self.record_audit("readFile", AuditOutcome::Allowed, &relative_path);
                Ok(AgentToolExecutionResult::Completed {
                    output: serde_json::to_value(doc)
                        .map_err(|e| NorythError::Settings(e.to_string()))?,
                })
            }
            AgentToolRequest::ListFiles { max_depth } => {
                if !self.policy.allow_workspace_read {
                    self.record_audit("listFiles", AuditOutcome::Blocked, "tree");
                    return Err(NorythError::PermissionDenied(
                        "workspace read capability is disabled".to_string(),
                    ));
                }
                let tree = ws.list_tree(max_depth.unwrap_or(4).min(8))?;
                self.record_audit("listFiles", AuditOutcome::Allowed, "tree");
                Ok(AgentToolExecutionResult::Completed {
                    output: serde_json::to_value(tree)
                        .map_err(|e| NorythError::Settings(e.to_string()))?,
                })
            }
            AgentToolRequest::SearchText {
                query,
                case_sensitive,
            } => {
                if !self.policy.allow_workspace_search {
                    self.record_audit("searchText", AuditOutcome::Blocked, &query);
                    return Err(NorythError::PermissionDenied(
                        "workspace search capability is disabled".to_string(),
                    ));
                }
                let res = ws.search_text(&query, case_sensitive, 100)?;
                self.record_audit("searchText", AuditOutcome::Allowed, &query);
                Ok(AgentToolExecutionResult::Completed {
                    output: serde_json::to_value(res)
                        .map_err(|e| NorythError::Settings(e.to_string()))?,
                })
            }
            AgentToolRequest::ProposeEdit {
                relative_path,
                new_content,
                summary,
            } => {
                if is_sensitive_path(&relative_path) {
                    self.record_audit("proposeEdit", AuditOutcome::Blocked, &relative_path);
                    return Err(NorythError::PermissionDenied(format!(
                        "editing sensitive file blocked by agent policy: {relative_path}"
                    )));
                }
                // Validate path inside workspace before staging proposal.
                let original_content = match ws.read_file(&relative_path) {
                    Ok(doc) => doc.content,
                    Err(NorythError::NotFound(_)) => {
                        ws.resolve_new(&relative_path)?;
                        String::new()
                    }
                    Err(err) => return Err(err),
                };

                let action = PendingAgentAction {
                    id: Uuid::new_v4().to_string(),
                    status: PendingActionStatus::Pending,
                    created_at_ms: now_ms(),
                    payload: PendingActionPayload::EditProposal {
                        relative_path: relative_path.clone(),
                        original_content,
                        proposed_content: new_content,
                        summary,
                    },
                };

                self.insert_pending(action.clone())?;
                self.record_audit("proposeEdit", AuditOutcome::PendingApproval, &relative_path);
                Ok(AgentToolExecutionResult::RequiresApproval { action })
            }
            AgentToolRequest::RunCommand { command } => {
                let trimmed = command.trim();
                if trimmed.is_empty() || trimmed.contains('\0') {
                    self.record_audit("runCommand", AuditOutcome::Blocked, "invalid command");
                    return Err(NorythError::InvalidInput(
                        "command cannot be empty or contain null bytes".to_string(),
                    ));
                }

                let action = PendingAgentAction {
                    id: Uuid::new_v4().to_string(),
                    status: PendingActionStatus::Pending,
                    created_at_ms: now_ms(),
                    payload: PendingActionPayload::CommandExecution {
                        command: trimmed.to_string(),
                    },
                };

                self.insert_pending(action.clone())?;
                self.record_audit("runCommand", AuditOutcome::PendingApproval, trimmed);
                Ok(AgentToolExecutionResult::RequiresApproval { action })
            }
        }
    }

    pub fn list_pending(&self) -> Vec<PendingAgentAction> {
        self.pending
            .lock()
            .map(|g| {
                let mut list: Vec<_> = g
                    .values()
                    .filter(|a| a.status == PendingActionStatus::Pending)
                    .cloned()
                    .collect();
                list.sort_by_key(|a| a.created_at_ms);
                list
            })
            .unwrap_or_default()
    }

    pub fn approve_action(
        &self,
        ws: Option<&WorkspaceFs>,
        action_id: &str,
    ) -> NorythResult<PendingAgentAction> {
        let mut action = {
            let mut guard = self
                .pending
                .lock()
                .map_err(|_| NorythError::InvalidInput("pending lock poisoned".to_string()))?;
            let existing = guard
                .get_mut(action_id)
                .ok_or_else(|| NorythError::NotFound(format!("pending action {action_id}")))?;
            if existing.status != PendingActionStatus::Pending {
                return Err(NorythError::InvalidInput(format!(
                    "action {action_id} is no longer pending"
                )));
            }
            existing.status = PendingActionStatus::Approved;
            existing.clone()
        };

        match &action.payload {
            PendingActionPayload::EditProposal {
                relative_path,
                proposed_content,
                ..
            } => {
                let workspace = ws.ok_or_else(|| {
                    NorythError::NotFound("no workspace is currently open".to_string())
                })?;
                if is_sensitive_path(relative_path) {
                    return Err(NorythError::PermissionDenied(relative_path.clone()));
                }
                workspace.write_file(relative_path, proposed_content)?;
                self.record_audit("proposeEdit", AuditOutcome::Approved, relative_path);
            }
            PendingActionPayload::CommandExecution { command } => {
                self.record_audit("runCommand", AuditOutcome::Approved, command);
            }
        }

        action.status = PendingActionStatus::Approved;
        Ok(action)
    }

    pub fn reject_action(&self, action_id: &str) -> NorythResult<PendingAgentAction> {
        let action = {
            let mut guard = self
                .pending
                .lock()
                .map_err(|_| NorythError::InvalidInput("pending lock poisoned".to_string()))?;
            let existing = guard
                .get_mut(action_id)
                .ok_or_else(|| NorythError::NotFound(format!("pending action {action_id}")))?;
            if existing.status != PendingActionStatus::Pending {
                return Err(NorythError::InvalidInput(format!(
                    "action {action_id} is no longer pending"
                )));
            }
            existing.status = PendingActionStatus::Rejected;
            existing.clone()
        };

        match &action.payload {
            PendingActionPayload::EditProposal { relative_path, .. } => {
                self.record_audit("proposeEdit", AuditOutcome::Rejected, relative_path);
            }
            PendingActionPayload::CommandExecution { command } => {
                self.record_audit("runCommand", AuditOutcome::Rejected, command);
            }
        }

        Ok(action)
    }

    pub fn audit_log(&self) -> Vec<AgentAuditEntry> {
        self.audit.lock().map(|g| g.clone()).unwrap_or_default()
    }

    fn insert_pending(&self, action: PendingAgentAction) -> NorythResult<()> {
        let mut guard = self
            .pending
            .lock()
            .map_err(|_| NorythError::InvalidInput("pending lock poisoned".to_string()))?;
        guard.insert(action.id.clone(), action);
        Ok(())
    }

    fn record_audit(&self, tool: &str, outcome: AuditOutcome, detail: &str) {
        if let Ok(mut guard) = self.audit.lock() {
            if guard.len() >= 200 {
                guard.remove(0);
            }
            guard.push(AgentAuditEntry {
                id: Uuid::new_v4().to_string(),
                timestamp_ms: now_ms(),
                tool: tool.to_string(),
                outcome,
                detail: detail.to_string(),
            });
        }
    }
}

pub fn is_sensitive_path(relative_path: &str) -> bool {
    let normalized = relative_path.replace('\\', "/").to_ascii_lowercase();
    for seg in DEFAULT_BLOCKED_SEGMENTS {
        if normalized == *seg
            || normalized.starts_with(&format!("{seg}/"))
            || normalized.ends_with(&format!("/{seg}"))
            || normalized.contains(&format!("/{seg}/"))
        {
            return true;
        }
    }
    DEFAULT_BLOCKED_EXTENSIONS
        .iter()
        .any(|ext| normalized.ends_with(ext))
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn make_temp_ws(name: &str) -> PathBufPair {
        let dir = std::env::temp_dir().join(format!("noryth_agent_{name}_{}", now_ms()));
        fs::create_dir_all(&dir).unwrap();
        let ws = WorkspaceFs::open(&dir).unwrap();
        PathBufPair { dir, ws }
    }

    struct PathBufPair {
        dir: std::path::PathBuf,
        ws: WorkspaceFs,
    }

    impl Drop for PathBufPair {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.dir);
        }
    }

    #[test]
    fn blocks_sensitive_secret_paths() {
        let pair = make_temp_ws("secrets");
        pair.ws.create_file(".env").unwrap();
        pair.ws.write_file(".env", "SECRET=123").unwrap();

        let sandbox = AgentSandbox::default();
        let res = sandbox.execute_tool(
            &pair.ws,
            AgentToolRequest::ReadFile {
                relative_path: ".env".to_string(),
            },
        );
        assert!(matches!(res, Err(NorythError::PermissionDenied(_))));
        assert!(is_sensitive_path("keys/prod.pem"));
        assert!(is_sensitive_path(".ssh/id_rsa"));
    }

    #[test]
    fn propose_edit_stages_without_modifying_disk_until_approved() {
        let pair = make_temp_ws("edit");
        pair.ws.create_file("hello.txt").unwrap();
        pair.ws.write_file("hello.txt", "before").unwrap();

        let sandbox = AgentSandbox::default();
        let res = sandbox
            .execute_tool(
                &pair.ws,
                AgentToolRequest::ProposeEdit {
                    relative_path: "hello.txt".to_string(),
                    new_content: "after".to_string(),
                    summary: "Update greeting".to_string(),
                },
            )
            .unwrap();

        let action_id = match res {
            AgentToolExecutionResult::RequiresApproval { action } => action.id,
            _ => panic!("expected approval gate"),
        };

        // Disk must remain untouched before approval.
        assert_eq!(pair.ws.read_file("hello.txt").unwrap().content, "before");
        assert_eq!(sandbox.list_pending().len(), 1);

        sandbox.approve_action(Some(&pair.ws), &action_id).unwrap();
        assert_eq!(pair.ws.read_file("hello.txt").unwrap().content, "after");
        assert_eq!(sandbox.list_pending().len(), 0);
    }

    #[test]
    fn run_command_requires_approval_and_can_be_rejected() {
        let pair = make_temp_ws("cmd");
        let sandbox = AgentSandbox::default();

        let res = sandbox
            .execute_tool(
                &pair.ws,
                AgentToolRequest::RunCommand {
                    command: "cargo test".to_string(),
                },
            )
            .unwrap();

        let action_id = match res {
            AgentToolExecutionResult::RequiresApproval { action } => action.id,
            _ => panic!("expected approval gate"),
        };

        let rejected = sandbox.reject_action(&action_id).unwrap();
        assert_eq!(rejected.status, PendingActionStatus::Rejected);
        assert!(sandbox.approve_action(Some(&pair.ws), &action_id).is_err());
        assert_eq!(sandbox.audit_log().len(), 2);
    }
}
