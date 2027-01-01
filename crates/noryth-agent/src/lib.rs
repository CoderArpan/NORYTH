use noryth_core::{NorythError, NorythResult};
use noryth_filesystem::WorkspaceFs;
use noryth_language::detect_language;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::Path;
use std::process::Command;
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
    pub allow_git_read: bool,
    pub require_approval_for_edits: bool,
    pub require_approval_for_commands: bool,
}

impl Default for CapabilityPolicy {
    fn default() -> Self {
        Self {
            allow_workspace_read: true,
            allow_workspace_search: true,
            allow_git_read: true,
            require_approval_for_edits: true,
            require_approval_for_commands: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolDescriptor {
    pub name: &'static str,
    pub category: &'static str,
    pub description: &'static str,
    pub requires_approval: bool,
}

pub fn core_tool_catalog() -> Vec<ToolDescriptor> {
    vec![
        ToolDescriptor {
            name: "readFile",
            category: "filesystem",
            description: "Read UTF-8 file contents within workspace",
            requires_approval: false,
        },
        ToolDescriptor {
            name: "listFiles",
            category: "filesystem",
            description: "List workspace directory tree",
            requires_approval: false,
        },
        ToolDescriptor {
            name: "searchText",
            category: "filesystem",
            description: "Search text across workspace files",
            requires_approval: false,
        },
        ToolDescriptor {
            name: "getFileInfo",
            category: "filesystem",
            description: "Inspect file metadata and detected language",
            requires_approval: false,
        },
        ToolDescriptor {
            name: "proposeEdit",
            category: "filesystem",
            description: "Stage an edit proposal for a workspace file",
            requires_approval: true,
        },
        ToolDescriptor {
            name: "createFile",
            category: "filesystem",
            description: "Stage creating a new workspace file",
            requires_approval: true,
        },
        ToolDescriptor {
            name: "renameEntry",
            category: "filesystem",
            description: "Stage renaming a workspace file or directory",
            requires_approval: true,
        },
        ToolDescriptor {
            name: "deleteEntry",
            category: "filesystem",
            description: "Stage deleting a workspace file or directory",
            requires_approval: true,
        },
        ToolDescriptor {
            name: "gitStatus",
            category: "git",
            description: "Inspect git branch and working tree status",
            requires_approval: false,
        },
        ToolDescriptor {
            name: "gitDiff",
            category: "git",
            description: "Inspect git diff for workspace or file",
            requires_approval: false,
        },
        ToolDescriptor {
            name: "gitLog",
            category: "git",
            description: "List recent git commits",
            requires_approval: false,
        },
        ToolDescriptor {
            name: "gitBranches",
            category: "git",
            description: "List local git branches",
            requires_approval: false,
        },
        ToolDescriptor {
            name: "runCommand",
            category: "terminal",
            description: "Stage a shell command for explicit approval",
            requires_approval: true,
        },
        ToolDescriptor {
            name: "listTools",
            category: "discovery",
            description: "List available tools by optional category",
            requires_approval: false,
        },
    ]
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
    GetFileInfo {
        #[serde(rename = "relativePath")]
        relative_path: String,
    },
    ProposeEdit {
        #[serde(rename = "relativePath")]
        relative_path: String,
        #[serde(rename = "newContent")]
        new_content: String,
        summary: String,
    },
    CreateFile {
        #[serde(rename = "relativePath")]
        relative_path: String,
        content: String,
    },
    RenameEntry {
        #[serde(rename = "fromRelative")]
        from_relative: String,
        #[serde(rename = "toRelative")]
        to_relative: String,
    },
    DeleteEntry {
        #[serde(rename = "relativePath")]
        relative_path: String,
    },
    GitStatus,
    GitDiff {
        #[serde(rename = "relativePath")]
        relative_path: Option<String>,
        staged: Option<bool>,
    },
    GitLog {
        limit: Option<usize>,
    },
    GitBranches,
    RunCommand {
        command: String,
    },
    ListTools {
        category: Option<String>,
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
    RenameProposal {
        #[serde(rename = "fromRelative")]
        from_relative: String,
        #[serde(rename = "toRelative")]
        to_relative: String,
    },
    DeleteProposal {
        #[serde(rename = "relativePath")]
        relative_path: String,
    },
    CommandExecution {
        command: String,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandExecutionOutput {
    pub exit_code: i32,
    pub stdout: String,
    pub stderr: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PendingAgentAction {
    pub id: String,
    pub status: PendingActionStatus,
    pub created_at_ms: u64,
    pub payload: PendingActionPayload,
    pub execution_output: Option<CommandExecutionOutput>,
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
                self.ensure_read_allowed("readFile", &relative_path)?;
                let doc = ws.read_file(&relative_path)?;
                self.record_audit("readFile", AuditOutcome::Allowed, &relative_path);
                to_completed(doc)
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
                to_completed(tree)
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
                to_completed(res)
            }
            AgentToolRequest::GetFileInfo { relative_path } => {
                self.ensure_read_allowed("getFileInfo", &relative_path)?;
                let abs = ws.resolve_existing(&relative_path)?;
                let meta = std::fs::metadata(&abs)?;
                let info = serde_json::json!({
                    "path": relative_path,
                    "isDir": meta.is_dir(),
                    "sizeBytes": meta.len(),
                    "language": detect_language(Path::new(&relative_path)),
                });
                self.record_audit("getFileInfo", AuditOutcome::Allowed, &relative_path);
                Ok(AgentToolExecutionResult::Completed { output: info })
            }
            AgentToolRequest::ProposeEdit {
                relative_path,
                new_content,
                summary,
            } => self.stage_edit("proposeEdit", ws, relative_path, new_content, summary),
            AgentToolRequest::CreateFile {
                relative_path,
                content,
            } => self.stage_edit(
                "createFile",
                ws,
                relative_path,
                content,
                "Create new file".to_string(),
            ),
            AgentToolRequest::RenameEntry {
                from_relative,
                to_relative,
            } => {
                if is_sensitive_path(&from_relative) || is_sensitive_path(&to_relative) {
                    self.record_audit("renameEntry", AuditOutcome::Blocked, &from_relative);
                    return Err(NorythError::PermissionDenied(
                        "renaming sensitive paths is blocked by agent policy".to_string(),
                    ));
                }
                ws.resolve_existing(&from_relative)?;
                ws.resolve_new(&to_relative)?;
                let action = self.stage_action(PendingActionPayload::RenameProposal {
                    from_relative: from_relative.clone(),
                    to_relative: to_relative.clone(),
                })?;
                self.record_audit(
                    "renameEntry",
                    AuditOutcome::PendingApproval,
                    &format!("{from_relative} -> {to_relative}"),
                );
                Ok(AgentToolExecutionResult::RequiresApproval { action })
            }
            AgentToolRequest::DeleteEntry { relative_path } => {
                if is_sensitive_path(&relative_path) {
                    self.record_audit("deleteEntry", AuditOutcome::Blocked, &relative_path);
                    return Err(NorythError::PermissionDenied(
                        "deleting sensitive paths is blocked by agent policy".to_string(),
                    ));
                }
                ws.resolve_existing(&relative_path)?;
                let action = self.stage_action(PendingActionPayload::DeleteProposal {
                    relative_path: relative_path.clone(),
                })?;
                self.record_audit("deleteEntry", AuditOutcome::PendingApproval, &relative_path);
                Ok(AgentToolExecutionResult::RequiresApproval { action })
            }
            AgentToolRequest::GitStatus => {
                self.ensure_git_allowed("gitStatus")?;
                let out = run_git(ws.root(), &["status", "--short", "--branch"])?;
                self.record_audit("gitStatus", AuditOutcome::Allowed, "status");
                to_completed(out)
            }
            AgentToolRequest::GitDiff {
                relative_path,
                staged,
            } => {
                self.ensure_git_allowed("gitDiff")?;
                let mut args = vec!["diff".to_string()];
                if staged.unwrap_or(false) {
                    args.push("--staged".to_string());
                }
                if let Some(rel) = relative_path.as_deref().filter(|s| !s.trim().is_empty()) {
                    if is_sensitive_path(rel) {
                        self.record_audit("gitDiff", AuditOutcome::Blocked, rel);
                        return Err(NorythError::PermissionDenied(rel.to_string()));
                    }
                    ws.resolve_existing(rel)?;
                    args.push("--".to_string());
                    args.push(rel.to_string());
                }
                let arg_refs: Vec<&str> = args.iter().map(|s| s.as_str()).collect();
                let out = run_git(ws.root(), &arg_refs)?;
                self.record_audit("gitDiff", AuditOutcome::Allowed, "diff");
                to_completed(out)
            }
            AgentToolRequest::GitLog { limit } => {
                self.ensure_git_allowed("gitLog")?;
                let n = limit.unwrap_or(10).clamp(1, 30).to_string();
                let out = run_git(ws.root(), &["log", "-n", &n, "--oneline"])?;
                self.record_audit("gitLog", AuditOutcome::Allowed, "log");
                to_completed(out)
            }
            AgentToolRequest::GitBranches => {
                self.ensure_git_allowed("gitBranches")?;
                let out = run_git(ws.root(), &["branch", "--list"])?;
                self.record_audit("gitBranches", AuditOutcome::Allowed, "branches");
                to_completed(out)
            }
            AgentToolRequest::RunCommand { command } => {
                let trimmed = command.trim();
                if trimmed.is_empty() || trimmed.contains('\0') {
                    self.record_audit("runCommand", AuditOutcome::Blocked, "invalid command");
                    return Err(NorythError::InvalidInput(
                        "command cannot be empty or contain null bytes".to_string(),
                    ));
                }

                let action = self.stage_action(PendingActionPayload::CommandExecution {
                    command: trimmed.to_string(),
                })?;
                self.record_audit("runCommand", AuditOutcome::PendingApproval, trimmed);
                Ok(AgentToolExecutionResult::RequiresApproval { action })
            }
            AgentToolRequest::ListTools { category } => {
                let tools: Vec<_> = core_tool_catalog()
                    .into_iter()
                    .filter(|t| {
                        category
                            .as_deref()
                            .map(|c| t.category.eq_ignore_ascii_case(c))
                            .unwrap_or(true)
                    })
                    .collect();
                self.record_audit("listTools", AuditOutcome::Allowed, "catalog");
                to_completed(tools)
            }
        }
    }

    fn ensure_read_allowed(&self, tool: &str, relative_path: &str) -> NorythResult<()> {
        if !self.policy.allow_workspace_read {
            self.record_audit(tool, AuditOutcome::Blocked, relative_path);
            return Err(NorythError::PermissionDenied(
                "workspace read capability is disabled".to_string(),
            ));
        }
        if is_sensitive_path(relative_path) {
            self.record_audit(tool, AuditOutcome::Blocked, relative_path);
            return Err(NorythError::PermissionDenied(format!(
                "access to sensitive file blocked by agent policy: {relative_path}"
            )));
        }
        Ok(())
    }

    fn ensure_git_allowed(&self, tool: &str) -> NorythResult<()> {
        if !self.policy.allow_git_read {
            self.record_audit(tool, AuditOutcome::Blocked, "git");
            return Err(NorythError::PermissionDenied(
                "git read capability is disabled".to_string(),
            ));
        }
        Ok(())
    }

    fn stage_edit(
        &self,
        tool: &str,
        ws: &WorkspaceFs,
        relative_path: String,
        new_content: String,
        summary: String,
    ) -> NorythResult<AgentToolExecutionResult> {
        if is_sensitive_path(&relative_path) {
            self.record_audit(tool, AuditOutcome::Blocked, &relative_path);
            return Err(NorythError::PermissionDenied(format!(
                "editing sensitive file blocked by agent policy: {relative_path}"
            )));
        }

        let original_content = match ws.read_file(&relative_path) {
            Ok(doc) => doc.content,
            Err(NorythError::NotFound(_)) => {
                ws.resolve_new(&relative_path)?;
                String::new()
            }
            Err(err) => return Err(err),
        };

        let action = self.stage_action(PendingActionPayload::EditProposal {
            relative_path: relative_path.clone(),
            original_content,
            proposed_content: new_content,
            summary,
        })?;
        self.record_audit(tool, AuditOutcome::PendingApproval, &relative_path);
        Ok(AgentToolExecutionResult::RequiresApproval { action })
    }

    fn stage_action(&self, payload: PendingActionPayload) -> NorythResult<PendingAgentAction> {
        let action = PendingAgentAction {
            id: Uuid::new_v4().to_string(),
            status: PendingActionStatus::Pending,
            created_at_ms: now_ms(),
            payload,
            execution_output: None,
        };
        self.insert_pending(action.clone())?;
        Ok(action)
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
            PendingActionPayload::RenameProposal {
                from_relative,
                to_relative,
            } => {
                let workspace = ws.ok_or_else(|| {
                    NorythError::NotFound("no workspace is currently open".to_string())
                })?;
                if is_sensitive_path(from_relative) || is_sensitive_path(to_relative) {
                    return Err(NorythError::PermissionDenied(from_relative.clone()));
                }
                workspace.rename(from_relative, to_relative)?;
                self.record_audit(
                    "renameEntry",
                    AuditOutcome::Approved,
                    &format!("{from_relative} -> {to_relative}"),
                );
            }
            PendingActionPayload::DeleteProposal { relative_path } => {
                let workspace = ws.ok_or_else(|| {
                    NorythError::NotFound("no workspace is currently open".to_string())
                })?;
                if is_sensitive_path(relative_path) {
                    return Err(NorythError::PermissionDenied(relative_path.clone()));
                }
                workspace.delete(relative_path)?;
                self.record_audit("deleteEntry", AuditOutcome::Approved, relative_path);
            }
            PendingActionPayload::CommandExecution { command } => {
                let workspace = ws.ok_or_else(|| {
                    NorythError::NotFound("no workspace is currently open".to_string())
                })?;
                let out = execute_approved_shell(workspace.root(), command)?;
                action.execution_output = Some(out);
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
            PendingActionPayload::RenameProposal { from_relative, .. } => {
                self.record_audit("renameEntry", AuditOutcome::Rejected, from_relative);
            }
            PendingActionPayload::DeleteProposal { relative_path } => {
                self.record_audit("deleteEntry", AuditOutcome::Rejected, relative_path);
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

fn to_completed<T: Serialize>(value: T) -> NorythResult<AgentToolExecutionResult> {
    Ok(AgentToolExecutionResult::Completed {
        output: serde_json::to_value(value).map_err(|e| NorythError::Settings(e.to_string()))?,
    })
}

fn run_git(cwd: &Path, args: &[&str]) -> NorythResult<String> {
    let output = Command::new("git")
        .args(args)
        .current_dir(cwd)
        .output()
        .map_err(|e| NorythError::Terminal(format!("git execution failed: {e}")))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(NorythError::InvalidInput(if stderr.is_empty() {
            "not a git repository or git command failed".to_string()
        } else {
            stderr
        }));
    }

    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    Ok(stdout.chars().take(16_000).collect())
}

fn execute_approved_shell(cwd: &Path, command: &str) -> NorythResult<CommandExecutionOutput> {
    #[cfg(target_os = "windows")]
    let output = Command::new("powershell.exe")
        .args(["-NoProfile", "-Command", command])
        .current_dir(cwd)
        .output()
        .map_err(|e| NorythError::Terminal(format!("command execution failed: {e}")))?;

    #[cfg(not(target_os = "windows"))]
    let output = Command::new("sh")
        .args(["-c", command])
        .current_dir(cwd)
        .output()
        .map_err(|e| NorythError::Terminal(format!("command execution failed: {e}")))?;

    Ok(CommandExecutionOutput {
        exit_code: output.status.code().unwrap_or(-1),
        stdout: String::from_utf8_lossy(&output.stdout)
            .chars()
            .take(12_000)
            .collect(),
        stderr: String::from_utf8_lossy(&output.stderr)
            .chars()
            .take(12_000)
            .collect(),
    })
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

    #[test]
    fn lists_core_tools_and_stages_rename_delete() {
        let pair = make_temp_ws("tools");
        pair.ws.create_file("a.rs").unwrap();
        let sandbox = AgentSandbox::default();

        let catalog = sandbox
            .execute_tool(
                &pair.ws,
                AgentToolRequest::ListTools {
                    category: Some("git".to_string()),
                },
            )
            .unwrap();
        match catalog {
            AgentToolExecutionResult::Completed { output } => {
                assert_eq!(output.as_array().unwrap().len(), 4);
            }
            _ => panic!("expected tool list"),
        }

        let ren = sandbox
            .execute_tool(
                &pair.ws,
                AgentToolRequest::RenameEntry {
                    from_relative: "a.rs".to_string(),
                    to_relative: "b.rs".to_string(),
                },
            )
            .unwrap();
        let ren_id = match ren {
            AgentToolExecutionResult::RequiresApproval { action } => action.id,
            _ => panic!("expected approval"),
        };
        sandbox.approve_action(Some(&pair.ws), &ren_id).unwrap();
        assert!(pair.ws.read_file("b.rs").is_ok());

        let del = sandbox
            .execute_tool(
                &pair.ws,
                AgentToolRequest::DeleteEntry {
                    relative_path: "b.rs".to_string(),
                },
            )
            .unwrap();
        let del_id = match del {
            AgentToolExecutionResult::RequiresApproval { action } => action.id,
            _ => panic!("expected approval"),
        };
        sandbox.approve_action(Some(&pair.ws), &del_id).unwrap();
        assert!(pair.ws.read_file("b.rs").is_err());
    }
}
