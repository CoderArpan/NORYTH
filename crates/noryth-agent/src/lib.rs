use noryth_core::{NorythError, NorythResult};
use noryth_filesystem::{FileNode, WorkspaceFs};
use noryth_language::detect_language;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::io::Read;
use std::path::Path;
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use uuid::Uuid;

const COMMAND_TIMEOUT: Duration = Duration::from_secs(30);
const MAX_COMMAND_OUTPUT_BYTES: u64 = 16 * 1024;

const DEFAULT_BLOCKED_NAMES: &[&str] = &[
    ".env",
    ".envrc",
    ".npmrc",
    ".pypirc",
    ".netrc",
    "_netrc",
    ".pgpass",
    ".my.cnf",
    ".git-credentials",
    "credentials",
    "credentials.json",
    "application_default_credentials.json",
    "kubeconfig",
    "id_rsa",
    "id_ed25519",
    "id_ecdsa",
];
const DEFAULT_BLOCKED_DIRS: &[&str] = &[
    ".ssh",
    ".aws",
    ".kube",
    ".docker",
    ".azure",
    ".config/gcloud",
    ".config/gh",
    ".terraform.d",
    ".git/config",
    ".git/credentials",
];
const DEFAULT_BLOCKED_EXTENSIONS: &[&str] = &[
    ".env", ".pem", ".key", ".p12", ".pfx", ".jks", ".tfvars", ".tfstate", ".backup",
];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CapabilityPolicy {
    pub allow_workspace_read: bool,
    pub allow_workspace_search: bool,
    pub allow_git_read: bool,
    pub require_approval_for_edits: bool,
    pub require_approval_for_commands: bool,
    pub extra_blocked_patterns: Vec<String>,
}

impl Default for CapabilityPolicy {
    fn default() -> Self {
        Self {
            allow_workspace_read: true,
            allow_workspace_search: true,
            allow_git_read: true,
            require_approval_for_edits: true,
            require_approval_for_commands: true,
            extra_blocked_patterns: Vec::new(),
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
            description: "Stage an edit proposal for an existing workspace file",
            requires_approval: true,
        },
        ToolDescriptor {
            name: "createFile",
            category: "filesystem",
            description: "Stage creating a new workspace file (fails if file already exists)",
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
            description: "Stage a shell command for explicit user approval",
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
        #[serde(rename = "originalHash")]
        original_hash: String,
        #[serde(rename = "proposedContent")]
        proposed_content: String,
        summary: String,
    },
    CreateProposal {
        #[serde(rename = "relativePath")]
        relative_path: String,
        content: String,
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
    pub timed_out: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PendingAgentAction {
    pub id: String,
    pub status: PendingActionStatus,
    pub created_at_ms: u64,
    pub workspace_root: String,
    pub workspace_name: String,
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
    RequiresApproval { action: Box<PendingAgentAction> },
}

/// Capability-gated agent tool approval system with workspace-bound approvals,
/// stale-content hash checks, secret-path filtering, and an audit log.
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
                let filtered = filter_sensitive_tree(tree, |p| self.is_blocked_path(p));
                self.record_audit("listFiles", AuditOutcome::Allowed, "tree");
                to_completed(filtered)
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
                let res = ws.search_text_filtered(&query, case_sensitive, 100, &|rel| {
                    self.is_blocked_path(rel)
                })?;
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
            } => self.stage_edit(ws, relative_path, new_content, summary),
            AgentToolRequest::CreateFile {
                relative_path,
                content,
            } => self.stage_create(ws, relative_path, content),
            AgentToolRequest::RenameEntry {
                from_relative,
                to_relative,
            } => {
                if self.is_blocked_path(&from_relative) || self.is_blocked_path(&to_relative) {
                    self.record_audit("renameEntry", AuditOutcome::Blocked, &from_relative);
                    return Err(NorythError::PermissionDenied(
                        "renaming sensitive paths is blocked by agent policy".to_string(),
                    ));
                }
                ws.resolve_existing(&from_relative)?;
                ws.resolve_new(&to_relative)?;
                let action = self.stage_action(
                    ws,
                    PendingActionPayload::RenameProposal {
                        from_relative: from_relative.clone(),
                        to_relative: to_relative.clone(),
                    },
                )?;
                self.record_audit(
                    "renameEntry",
                    AuditOutcome::PendingApproval,
                    &format!("{from_relative} -> {to_relative}"),
                );
                Ok(AgentToolExecutionResult::RequiresApproval {
                    action: Box::new(action),
                })
            }
            AgentToolRequest::DeleteEntry { relative_path } => {
                if self.is_blocked_path(&relative_path) {
                    self.record_audit("deleteEntry", AuditOutcome::Blocked, &relative_path);
                    return Err(NorythError::PermissionDenied(
                        "deleting sensitive paths is blocked by agent policy".to_string(),
                    ));
                }
                ws.resolve_existing(&relative_path)?;
                let action = self.stage_action(
                    ws,
                    PendingActionPayload::DeleteProposal {
                        relative_path: relative_path.clone(),
                    },
                )?;
                self.record_audit("deleteEntry", AuditOutcome::PendingApproval, &relative_path);
                Ok(AgentToolExecutionResult::RequiresApproval {
                    action: Box::new(action),
                })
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
                let is_staged = staged.unwrap_or(false);
                if let Some(rel) = relative_path.as_deref().filter(|s| !s.trim().is_empty()) {
                    if self.is_blocked_path(rel) {
                        self.record_audit("gitDiff", AuditOutcome::Blocked, rel);
                        return Err(NorythError::PermissionDenied(rel.to_string()));
                    }
                    ws.resolve_existing(rel)?;
                    let mut args = vec!["diff"];
                    if is_staged {
                        args.push("--staged");
                    }
                    args.push("--");
                    args.push(rel);
                    let out = run_git(ws.root(), &args)?;
                    self.record_audit("gitDiff", AuditOutcome::Allowed, "diff");
                    return to_completed(out);
                }

                // Enumerate changed paths with NUL delimiters (`-z`) so spaces or quoted
                // filenames cannot bypass the sensitive-path filter.
                let mut name_args = vec!["diff", "--name-only", "-z"];
                if is_staged {
                    name_args.push("--staged");
                }
                let raw_names = run_git_bytes(ws.root(), &name_args)?;
                let (allowed_paths, redacted_notices) =
                    partition_git_diff_paths(&raw_names, |p| self.is_blocked_path(p));

                let mut output = redacted_notices.join("\n");
                if !allowed_paths.is_empty() {
                    let mut diff_args: Vec<&str> = vec!["diff"];
                    if is_staged {
                        diff_args.push("--staged");
                    }
                    diff_args.push("--");
                    for p in &allowed_paths {
                        diff_args.push(p.as_str());
                    }
                    let diff_text = run_git(ws.root(), &diff_args)?;
                    if !output.is_empty() && !diff_text.is_empty() {
                        output.push('\n');
                    }
                    output.push_str(&diff_text);
                }

                self.record_audit("gitDiff", AuditOutcome::Allowed, "diff");
                to_completed(output)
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

                let action = self.stage_action(
                    ws,
                    PendingActionPayload::CommandExecution {
                        command: trimmed.to_string(),
                    },
                )?;
                self.record_audit("runCommand", AuditOutcome::PendingApproval, trimmed);
                Ok(AgentToolExecutionResult::RequiresApproval {
                    action: Box::new(action),
                })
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

    fn is_blocked_path(&self, relative_path: &str) -> bool {
        if is_sensitive_path(relative_path) {
            return true;
        }
        let normalized = relative_path.replace('\\', "/").to_ascii_lowercase();
        self.policy
            .extra_blocked_patterns
            .iter()
            .any(|p| !p.is_empty() && normalized.contains(&p.to_ascii_lowercase()))
    }

    fn ensure_read_allowed(&self, tool: &str, relative_path: &str) -> NorythResult<()> {
        if !self.policy.allow_workspace_read {
            self.record_audit(tool, AuditOutcome::Blocked, relative_path);
            return Err(NorythError::PermissionDenied(
                "workspace read capability is disabled".to_string(),
            ));
        }
        if self.is_blocked_path(relative_path) {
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
        ws: &WorkspaceFs,
        relative_path: String,
        new_content: String,
        summary: String,
    ) -> NorythResult<AgentToolExecutionResult> {
        if self.is_blocked_path(&relative_path) {
            self.record_audit("proposeEdit", AuditOutcome::Blocked, &relative_path);
            return Err(NorythError::PermissionDenied(format!(
                "editing sensitive file blocked by agent policy: {relative_path}"
            )));
        }

        let doc = ws.read_file(&relative_path)?;
        let original_hash = sha256_hex(&doc.content);

        let action = self.stage_action(
            ws,
            PendingActionPayload::EditProposal {
                relative_path: relative_path.clone(),
                original_content: doc.content,
                original_hash,
                proposed_content: new_content,
                summary,
            },
        )?;
        self.record_audit("proposeEdit", AuditOutcome::PendingApproval, &relative_path);
        Ok(AgentToolExecutionResult::RequiresApproval {
            action: Box::new(action),
        })
    }

    fn stage_create(
        &self,
        ws: &WorkspaceFs,
        relative_path: String,
        content: String,
    ) -> NorythResult<AgentToolExecutionResult> {
        if self.is_blocked_path(&relative_path) {
            self.record_audit("createFile", AuditOutcome::Blocked, &relative_path);
            return Err(NorythError::PermissionDenied(format!(
                "creating sensitive file blocked by agent policy: {relative_path}"
            )));
        }

        if ws.resolve_existing(&relative_path).is_ok() {
            self.record_audit("createFile", AuditOutcome::Blocked, &relative_path);
            return Err(NorythError::AlreadyExists(relative_path));
        }
        ws.resolve_new(&relative_path)?;

        let action = self.stage_action(
            ws,
            PendingActionPayload::CreateProposal {
                relative_path: relative_path.clone(),
                content,
            },
        )?;
        self.record_audit("createFile", AuditOutcome::PendingApproval, &relative_path);
        Ok(AgentToolExecutionResult::RequiresApproval {
            action: Box::new(action),
        })
    }

    fn stage_action(
        &self,
        ws: &WorkspaceFs,
        payload: PendingActionPayload,
    ) -> NorythResult<PendingAgentAction> {
        let info = ws.info();
        let action = PendingAgentAction {
            id: Uuid::new_v4().to_string(),
            status: PendingActionStatus::Pending,
            created_at_ms: now_ms(),
            workspace_root: info.root_path,
            workspace_name: info.name,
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
        let workspace =
            ws.ok_or_else(|| NorythError::NotFound("no workspace is currently open".to_string()))?;
        let current_root = workspace.info().root_path;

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
            if existing.workspace_root != current_root {
                return Err(NorythError::PermissionDenied(format!(
                    "pending action belongs to workspace '{}' and cannot be applied to '{}'",
                    existing.workspace_name,
                    workspace.info().name
                )));
            }
            existing.status = PendingActionStatus::Approved;
            existing.clone()
        };

        match &action.payload {
            PendingActionPayload::EditProposal {
                relative_path,
                original_hash,
                proposed_content,
                ..
            } => {
                if self.is_blocked_path(relative_path) {
                    return Err(NorythError::PermissionDenied(relative_path.clone()));
                }
                let current_doc = workspace.read_file(relative_path)?;
                if sha256_hex(&current_doc.content) != *original_hash {
                    self.record_audit("proposeEdit", AuditOutcome::Blocked, relative_path);
                    return Err(NorythError::InvalidInput(format!(
                        "stale edit proposal: '{relative_path}' changed on disk since proposal was staged"
                    )));
                }
                workspace.write_file(relative_path, proposed_content)?;
                self.record_audit("proposeEdit", AuditOutcome::Approved, relative_path);
            }
            PendingActionPayload::CreateProposal {
                relative_path,
                content,
            } => {
                if self.is_blocked_path(relative_path) {
                    return Err(NorythError::PermissionDenied(relative_path.clone()));
                }
                workspace.create_file(relative_path)?;
                workspace.write_file(relative_path, content)?;
                self.record_audit("createFile", AuditOutcome::Approved, relative_path);
            }
            PendingActionPayload::RenameProposal {
                from_relative,
                to_relative,
            } => {
                if self.is_blocked_path(from_relative) || self.is_blocked_path(to_relative) {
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
                if self.is_blocked_path(relative_path) {
                    return Err(NorythError::PermissionDenied(relative_path.clone()));
                }
                workspace.delete(relative_path)?;
                self.record_audit("deleteEntry", AuditOutcome::Approved, relative_path);
            }
            PendingActionPayload::CommandExecution { command } => {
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
            PendingActionPayload::CreateProposal { relative_path, .. } => {
                self.record_audit("createFile", AuditOutcome::Rejected, relative_path);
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

fn sha256_hex(content: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(content.as_bytes());
    format!("{:x}", hasher.finalize())
}

fn to_completed<T: Serialize>(value: T) -> NorythResult<AgentToolExecutionResult> {
    Ok(AgentToolExecutionResult::Completed {
        output: serde_json::to_value(value).map_err(|e| NorythError::Settings(e.to_string()))?,
    })
}

fn kill_process_tree(pid: u32) {
    #[cfg(target_os = "windows")]
    {
        let _ = Command::new("taskkill")
            .args(["/F", "/T", "/PID", &pid.to_string()])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }
    #[cfg(not(target_os = "windows"))]
    {
        // Terminate the entire process group created via `process_group(0)` on spawn.
        let pgid = format!("-{pid}");
        let _ = Command::new("kill")
            .args(["-KILL", &pgid])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }
}

fn filter_sensitive_tree<F>(nodes: Vec<FileNode>, is_blocked: F) -> Vec<FileNode>
where
    F: Fn(&str) -> bool + Copy,
{
    nodes
        .into_iter()
        .filter(|n| !is_blocked(&n.path))
        .map(|mut n| {
            if let Some(children) = n.children.take() {
                n.children = Some(filter_sensitive_tree(children, is_blocked));
            }
            n
        })
        .collect()
}

fn run_git_bytes(cwd: &Path, args: &[&str]) -> NorythResult<Vec<u8>> {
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

    Ok(output.stdout)
}

fn run_git(cwd: &Path, args: &[&str]) -> NorythResult<String> {
    let bytes = run_git_bytes(cwd, args)?;
    let stdout = String::from_utf8_lossy(&bytes).to_string();
    Ok(stdout.chars().take(16_000).collect())
}

fn partition_git_diff_paths<F>(raw_nul_paths: &[u8], is_blocked: F) -> (Vec<String>, Vec<String>)
where
    F: Fn(&str) -> bool,
{
    let mut allowed = Vec::new();
    let mut redacted = Vec::new();

    for slice in raw_nul_paths.split(|&b| b == 0) {
        if slice.is_empty() {
            continue;
        }
        let path = String::from_utf8_lossy(slice).to_string();
        if is_blocked(&path) {
            redacted.push(format!("[REDACTED sensitive diff for {path}]"));
        } else {
            allowed.push(path);
        }
    }

    (allowed, redacted)
}

fn execute_approved_shell(cwd: &Path, command: &str) -> NorythResult<CommandExecutionOutput> {
    #[cfg(target_os = "windows")]
    let mut child = Command::new("powershell.exe")
        .args(["-NoProfile", "-Command", command])
        .current_dir(cwd)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| NorythError::Terminal(format!("command execution failed: {e}")))?;

    #[cfg(not(target_os = "windows"))]
    let mut child = {
        use std::os::unix::process::CommandExt;
        let mut cmd = Command::new("sh");
        cmd.args(["-c", command])
            .current_dir(cwd)
            .process_group(0)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        cmd.spawn()
            .map_err(|e| NorythError::Terminal(format!("command execution failed: {e}")))?
    };

    let mut stdout_pipe = child.stdout.take();
    let mut stderr_pipe = child.stderr.take();

    let out_handle = std::thread::spawn(move || {
        let mut buf = Vec::new();
        if let Some(ref mut pipe) = stdout_pipe {
            let _ = pipe.take(MAX_COMMAND_OUTPUT_BYTES).read_to_end(&mut buf);
        }
        String::from_utf8_lossy(&buf).to_string()
    });

    let err_handle = std::thread::spawn(move || {
        let mut buf = Vec::new();
        if let Some(ref mut pipe) = stderr_pipe {
            let _ = pipe.take(MAX_COMMAND_OUTPUT_BYTES).read_to_end(&mut buf);
        }
        String::from_utf8_lossy(&buf).to_string()
    });

    let start = Instant::now();
    let mut timed_out = false;
    let exit_code = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status.code().unwrap_or(-1),
            Ok(None) => {
                if start.elapsed() >= COMMAND_TIMEOUT {
                    timed_out = true;
                    kill_process_tree(child.id());
                    let _ = child.kill();
                    let _ = child.wait();
                    break -1;
                }
                std::thread::sleep(Duration::from_millis(40));
            }
            Err(_) => break -1,
        }
    };

    let stdout = out_handle.join().unwrap_or_default();
    let mut stderr = err_handle.join().unwrap_or_default();
    if timed_out {
        stderr.push_str("\n[Command timed out after 30s and was terminated]");
    }

    Ok(CommandExecutionOutput {
        exit_code,
        stdout,
        stderr,
        timed_out,
    })
}

pub fn is_sensitive_path(relative_path: &str) -> bool {
    let normalized = relative_path.replace('\\', "/").to_ascii_lowercase();
    let file_name = normalized.rsplit('/').next().unwrap_or(normalized.as_str());

    if DEFAULT_BLOCKED_NAMES.contains(&file_name)
        || file_name.starts_with(".env.")
        || file_name.starts_with("id_rsa")
        || file_name.starts_with("id_ed25519")
        || file_name.starts_with("id_ecdsa")
        || file_name.starts_with("service-account")
    {
        return true;
    }

    for dir in DEFAULT_BLOCKED_DIRS {
        if normalized == *dir
            || normalized.starts_with(&format!("{dir}/"))
            || normalized.contains(&format!("/{dir}/"))
            || normalized.ends_with(&format!("/{dir}"))
        {
            return true;
        }
    }

    DEFAULT_BLOCKED_EXTENSIONS
        .iter()
        .any(|ext| file_name.ends_with(ext))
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
        assert!(is_sensitive_path(".env.local"));
        assert!(is_sensitive_path(".env.production"));
        assert!(is_sensitive_path("config/.npmrc"));
        assert!(is_sensitive_path("keys/prod.pem"));
        assert!(is_sensitive_path(".ssh/id_rsa"));
    }

    #[test]
    fn rejects_cross_workspace_approval_and_stale_edits() {
        let ws_a = make_temp_ws("ws_a");
        let ws_b = make_temp_ws("ws_b");
        ws_a.ws.create_file("hello.txt").unwrap();
        ws_a.ws.write_file("hello.txt", "v1").unwrap();

        let sandbox = AgentSandbox::default();
        let res = sandbox
            .execute_tool(
                &ws_a.ws,
                AgentToolRequest::ProposeEdit {
                    relative_path: "hello.txt".to_string(),
                    new_content: "v2".to_string(),
                    summary: "Update".to_string(),
                },
            )
            .unwrap();
        let action_id = match res {
            AgentToolExecutionResult::RequiresApproval { action } => action.id,
            _ => panic!("expected approval"),
        };

        // Cross-workspace approval must fail.
        assert!(matches!(
            sandbox.approve_action(Some(&ws_b.ws), &action_id),
            Err(NorythError::PermissionDenied(_))
        ));

        // Modify file concurrently on disk -> stale edit must fail.
        ws_a.ws.write_file("hello.txt", "user_modified").unwrap();
        assert!(matches!(
            sandbox.approve_action(Some(&ws_a.ws), &action_id),
            Err(NorythError::InvalidInput(_))
        ));
    }

    #[test]
    fn create_file_fails_if_target_already_exists() {
        let pair = make_temp_ws("create_exists");
        pair.ws.create_file("existing.txt").unwrap();

        let sandbox = AgentSandbox::default();
        let res = sandbox.execute_tool(
            &pair.ws,
            AgentToolRequest::CreateFile {
                relative_path: "existing.txt".to_string(),
                content: "overwrite".to_string(),
            },
        );
        assert!(matches!(res, Err(NorythError::AlreadyExists(_))));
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

    #[test]
    fn search_text_excludes_sensitive_files() {
        let pair = make_temp_ws("search_secrets");
        pair.ws
            .write_file(".env", "API_SECRET=super_secret_token_123\n")
            .unwrap();
        pair.ws
            .write_file(".env.local", "API_SECRET=another_secret_456\n")
            .unwrap();
        pair.ws.create_dir("src").unwrap();
        pair.ws
            .write_file("src/main.rs", "const API_SECRET: &str = \"placeholder\";\n")
            .unwrap();

        let sandbox = AgentSandbox::default();
        let res = sandbox
            .execute_tool(
                &pair.ws,
                AgentToolRequest::SearchText {
                    query: "API_SECRET".to_string(),
                    case_sensitive: true,
                },
            )
            .unwrap();

        match res {
            AgentToolExecutionResult::Completed { output } => {
                let text = serde_json::to_string(&output).unwrap();
                assert!(text.contains("main.rs"));
                assert!(!text.contains("super_secret_token_123"));
                assert!(!text.contains("another_secret_456"));
                assert!(!text.contains(".env"));
            }
            _ => panic!("expected completed search result"),
        }
    }

    #[test]
    fn git_diff_redacts_sensitive_files() {
        let sandbox = AgentSandbox::default();
        let raw_nul = b"dir with spaces/.env.production\0src/lib.rs\0.docker/config.json\0";
        let (allowed, redacted) = partition_git_diff_paths(raw_nul, |p| sandbox.is_blocked_path(p));
        assert_eq!(allowed, vec!["src/lib.rs"]);
        assert_eq!(
            redacted,
            vec![
                "[REDACTED sensitive diff for dir with spaces/.env.production]",
                "[REDACTED sensitive diff for .docker/config.json]"
            ]
        );
    }

    #[test]
    fn list_files_hides_sensitive_entries_and_expanded_patterns() {
        let pair = make_temp_ws("list_secrets");
        pair.ws.create_dir("dir with spaces").unwrap();
        pair.ws.create_dir(".docker").unwrap();
        pair.ws.create_dir("src").unwrap();
        pair.ws.write_file(".envrc", "export SECRET=1\n").unwrap();
        pair.ws
            .write_file(".docker/config.json", "{\"auths\":{}}\n")
            .unwrap();
        pair.ws
            .write_file("dir with spaces/credentials", "key=123\n")
            .unwrap();
        pair.ws.write_file("src/main.rs", "fn main() {}\n").unwrap();

        assert!(is_sensitive_path(r"dir with spaces\CREDENTIALS"));
        assert!(is_sensitive_path(
            ".config/gcloud/application_default_credentials.json"
        ));
        assert!(is_sensitive_path("infra/prod.tfstate"));

        let sandbox = AgentSandbox::default();
        let res = sandbox
            .execute_tool(&pair.ws, AgentToolRequest::ListFiles { max_depth: Some(4) })
            .unwrap();
        match res {
            AgentToolExecutionResult::Completed { output } => {
                let text = serde_json::to_string(&output).unwrap();
                assert!(text.contains("main.rs"));
                assert!(!text.contains(".envrc"));
                assert!(!text.contains(".docker"));
                assert!(!text.contains("credentials"));
            }
            _ => panic!("expected completed tree"),
        }
    }
}
