use crate::filesystem::WorkspaceState;
use crate::security::{validate_terminal_size, IpcError};
use crate::terminal::TerminalState;
use noryth_agent::{
    AgentAuditEntry, AgentSandbox, AgentToolExecutionResult, AgentToolRequest, PendingAgentAction,
};
use noryth_ai::{
    AiChatResponse, AiConfig, AiConfigStore, AiGateway, AiKeyStore, AiMessage, AiProviderKind,
    AiStatus,
};
use noryth_core::{EditorSettings, NorythError};
use noryth_filesystem::{FileDocument, FileNode, SearchResult, WorkspaceInfo};
use noryth_settings::SettingsStore;
use noryth_terminal::{list_available_shells, ShellProfile, TerminalSessionInfo};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::Arc;
use tauri::{AppHandle, Emitter, State};

pub struct SettingsState {
    pub store: SettingsStore,
}

pub struct AiState {
    pub store: AiConfigStore,
    pub gateway: AiGateway,
}

#[derive(Default)]
pub struct AgentState {
    pub sandbox: AgentSandbox,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct TerminalOutputPayload {
    session_id: String,
    data: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct TerminalExitPayload {
    session_id: String,
}

#[tauri::command]
pub fn open_workspace(
    path: String,
    state: State<'_, WorkspaceState>,
) -> Result<WorkspaceInfo, IpcError> {
    state.set_workspace(&PathBuf::from(path))
}

#[tauri::command]
pub fn get_workspace_info(
    state: State<'_, WorkspaceState>,
) -> Result<Option<WorkspaceInfo>, IpcError> {
    state.info()
}

#[tauri::command]
pub fn list_workspace_tree(
    max_depth: Option<usize>,
    state: State<'_, WorkspaceState>,
) -> Result<Vec<FileNode>, IpcError> {
    let depth = max_depth.unwrap_or(6).min(12);
    state.with_workspace(|ws| ws.list_tree(depth))
}

#[tauri::command]
pub fn read_workspace_file(
    relative_path: String,
    state: State<'_, WorkspaceState>,
) -> Result<FileDocument, IpcError> {
    state.with_workspace(|ws| ws.read_file(&relative_path))
}

#[tauri::command]
pub fn write_workspace_file(
    relative_path: String,
    content: String,
    state: State<'_, WorkspaceState>,
) -> Result<u64, IpcError> {
    state.with_workspace(|ws| ws.write_file(&relative_path, &content))
}

#[tauri::command]
pub fn create_workspace_file(
    relative_path: String,
    state: State<'_, WorkspaceState>,
) -> Result<FileNode, IpcError> {
    state.with_workspace(|ws| ws.create_file(&relative_path))
}

#[tauri::command]
pub fn create_workspace_dir(
    relative_path: String,
    state: State<'_, WorkspaceState>,
) -> Result<FileNode, IpcError> {
    state.with_workspace(|ws| ws.create_dir(&relative_path))
}

#[tauri::command]
pub fn rename_workspace_entry(
    from_relative: String,
    to_relative: String,
    state: State<'_, WorkspaceState>,
) -> Result<String, IpcError> {
    state.with_workspace(|ws| ws.rename(&from_relative, &to_relative))
}

#[tauri::command]
pub fn delete_workspace_entry(
    relative_path: String,
    state: State<'_, WorkspaceState>,
) -> Result<(), IpcError> {
    state.with_workspace(|ws| ws.delete(&relative_path))
}

#[tauri::command]
pub fn search_workspace_text(
    query: String,
    case_sensitive: bool,
    max_results: Option<usize>,
    state: State<'_, WorkspaceState>,
) -> Result<SearchResult, IpcError> {
    let limit = max_results.unwrap_or(200);
    state.with_workspace(|ws| ws.search_text(&query, case_sensitive, limit))
}

#[tauri::command]
pub fn reveal_in_explorer(
    relative_path: String,
    state: State<'_, WorkspaceState>,
) -> Result<(), IpcError> {
    let target = state.with_workspace(|ws| ws.resolve_existing(&relative_path))?;
    #[cfg(target_os = "windows")]
    {
        let raw = target.to_string_lossy();
        let clean = raw.strip_prefix(r"\\?\").unwrap_or(&raw);
        std::process::Command::new("explorer.exe")
            .arg(format!("/select,{clean}"))
            .spawn()
            .map_err(|e| IpcError::from(NorythError::Io(e)))?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg("-R")
            .arg(&target)
            .spawn()
            .map_err(|e| IpcError::from(NorythError::Io(e)))?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let dir = if target.is_dir() {
            target.as_path()
        } else {
            target.parent().unwrap_or(target.as_path())
        };
        std::process::Command::new("xdg-open")
            .arg(dir)
            .spawn()
            .map_err(|e| IpcError::from(NorythError::Io(e)))?;
    }
    Ok(())
}

#[tauri::command]
pub fn get_settings(state: State<'_, SettingsState>) -> Result<EditorSettings, IpcError> {
    state.store.load().map_err(IpcError::from)
}

#[tauri::command]
pub fn update_settings(
    settings: EditorSettings,
    state: State<'_, SettingsState>,
) -> Result<EditorSettings, IpcError> {
    state.store.save(&settings).map_err(IpcError::from)
}

#[tauri::command]
pub fn list_terminal_shells() -> Vec<ShellProfile> {
    list_available_shells()
}

#[tauri::command]
pub fn spawn_terminal(
    cols: u16,
    rows: u16,
    shell_id: Option<String>,
    app: AppHandle,
    workspace: State<'_, WorkspaceState>,
    terminal: State<'_, TerminalState>,
) -> Result<TerminalSessionInfo, IpcError> {
    let (cols, rows) = validate_terminal_size(cols, rows)?;
    let cwd = workspace
        .with_workspace(|ws| Ok(ws.root().to_path_buf()))
        .unwrap_or_else(|_| std::env::current_dir().unwrap_or_else(|_| PathBuf::from(".")));

    let app_out = app.clone();
    let app_exit = app;

    terminal
        .manager
        .create_session(
            &cwd,
            cols,
            rows,
            shell_id.as_deref(),
            Arc::new(move |session_id, data| {
                let _ = app_out.emit(
                    "terminal-output",
                    TerminalOutputPayload { session_id, data },
                );
            }),
            Arc::new(move |session_id| {
                let _ = app_exit.emit("terminal-exit", TerminalExitPayload { session_id });
            }),
        )
        .map_err(IpcError::from)
}

#[tauri::command]
pub fn write_terminal(
    session_id: String,
    data: String,
    terminal: State<'_, TerminalState>,
) -> Result<(), IpcError> {
    terminal
        .manager
        .write(&session_id, &data)
        .map_err(IpcError::from)
}

#[tauri::command]
pub fn resize_terminal(
    session_id: String,
    cols: u16,
    rows: u16,
    terminal: State<'_, TerminalState>,
) -> Result<(), IpcError> {
    let (cols, rows) = validate_terminal_size(cols, rows)?;
    terminal
        .manager
        .resize(&session_id, cols, rows)
        .map_err(IpcError::from)
}

#[tauri::command]
pub fn close_terminal(
    session_id: String,
    terminal: State<'_, TerminalState>,
) -> Result<(), IpcError> {
    terminal.manager.close(&session_id).map_err(IpcError::from)
}

#[tauri::command]
pub fn get_ai_status(ai: State<'_, AiState>) -> Result<AiStatus, IpcError> {
    let config = ai.store.load()?;
    let has_api_key = AiKeyStore::has_key(config.provider);
    Ok(AiStatus {
        config,
        has_api_key,
    })
}

#[tauri::command]
pub fn save_ai_config(config: AiConfig, ai: State<'_, AiState>) -> Result<AiStatus, IpcError> {
    let saved = ai.store.save(config)?;
    let has_api_key = AiKeyStore::has_key(saved.provider);
    Ok(AiStatus {
        config: saved,
        has_api_key,
    })
}

#[tauri::command]
pub fn set_ai_api_key(provider: AiProviderKind, api_key: String) -> Result<bool, IpcError> {
    AiKeyStore::set_key(provider, &api_key)?;
    Ok(true)
}

#[tauri::command]
pub fn delete_ai_api_key(provider: AiProviderKind) -> Result<bool, IpcError> {
    AiKeyStore::delete_key(provider)?;
    Ok(false)
}

#[tauri::command]
pub async fn list_ollama_models(
    base_url: String,
    ai: State<'_, AiState>,
) -> Result<Vec<String>, IpcError> {
    ai.gateway
        .list_ollama_models(&base_url)
        .await
        .map_err(IpcError::from)
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct AiStreamChunkPayload {
    stream_id: String,
    delta: String,
}

#[tauri::command]
pub async fn ai_chat_stream(
    stream_id: String,
    messages: Vec<AiMessage>,
    fast_mode: bool,
    app: AppHandle,
    ai: State<'_, AiState>,
) -> Result<AiChatResponse, IpcError> {
    let config = ai.store.load()?;
    let api_key = AiKeyStore::get_key(config.provider)?;
    ai.gateway
        .chat_stream(
            &config,
            api_key.as_deref(),
            &messages,
            fast_mode,
            Arc::new(move |delta| {
                let _ = app.emit(
                    "ai-stream-chunk",
                    AiStreamChunkPayload {
                        stream_id: stream_id.clone(),
                        delta,
                    },
                );
            }),
        )
        .await
        .map_err(IpcError::from)
}

#[tauri::command]
pub async fn ai_chat(
    messages: Vec<AiMessage>,
    ai: State<'_, AiState>,
) -> Result<AiChatResponse, IpcError> {
    let config = ai.store.load()?;
    let api_key = AiKeyStore::get_key(config.provider)?;
    ai.gateway
        .chat(&config, api_key.as_deref(), &messages)
        .await
        .map_err(IpcError::from)
}

#[tauri::command]
pub fn agent_execute_tool(
    request: AgentToolRequest,
    workspace: State<'_, WorkspaceState>,
    agent: State<'_, AgentState>,
) -> Result<AgentToolExecutionResult, IpcError> {
    workspace.with_workspace(|ws| agent.sandbox.execute_tool(ws, request))
}

#[tauri::command]
pub fn agent_list_pending(agent: State<'_, AgentState>) -> Vec<PendingAgentAction> {
    agent.sandbox.list_pending()
}

#[tauri::command]
pub fn agent_approve_action(
    action_id: String,
    workspace: State<'_, WorkspaceState>,
    agent: State<'_, AgentState>,
) -> Result<PendingAgentAction, IpcError> {
    workspace.with_workspace(|ws| agent.sandbox.approve_action(Some(ws), &action_id))
}

#[tauri::command]
pub fn agent_reject_action(
    action_id: String,
    agent: State<'_, AgentState>,
) -> Result<PendingAgentAction, IpcError> {
    agent
        .sandbox
        .reject_action(&action_id)
        .map_err(IpcError::from)
}

#[tauri::command]
pub fn agent_get_audit_log(agent: State<'_, AgentState>) -> Vec<AgentAuditEntry> {
    agent.sandbox.audit_log()
}
