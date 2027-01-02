import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type {
  AgentAuditEntry,
  AgentToolExecutionResult,
  AgentToolRequest,
  AiChatResponse,
  AiConfig,
  AiMessage,
  AiProviderKind,
  AiStatus,
  EditorSettings,
  FileDocument,
  FileNode,
  IpcError,
  PendingAgentAction,
  SearchResult,
  ShellProfile,
  TerminalSessionInfo,
  WorkspaceInfo,
} from "@noryth/shared-types";

interface NorythCommandContract {
  open_workspace: { args: { path: string }; result: WorkspaceInfo };
  get_workspace_info: { args: undefined; result: WorkspaceInfo | null };
  list_workspace_tree: { args: { maxDepth: number }; result: FileNode[] };
  read_workspace_file: { args: { relativePath: string }; result: FileDocument };
  write_workspace_file: { args: { relativePath: string; content: string }; result: number };
  create_workspace_file: { args: { relativePath: string }; result: FileNode };
  create_workspace_dir: { args: { relativePath: string }; result: FileNode };
  rename_workspace_entry: { args: { fromRelative: string; toRelative: string }; result: string };
  delete_workspace_entry: { args: { relativePath: string }; result: void };
  search_workspace_text: {
    args: { query: string; caseSensitive: boolean; maxResults?: number };
    result: SearchResult;
  };
  reveal_in_explorer: { args: { relativePath: string }; result: void };
  get_settings: { args: undefined; result: EditorSettings };
  update_settings: { args: { settings: EditorSettings }; result: EditorSettings };
  list_terminal_shells: { args: undefined; result: ShellProfile[] };
  spawn_terminal: {
    args: { cols: number; rows: number; shellId?: string };
    result: TerminalSessionInfo;
  };
  write_terminal: { args: { sessionId: string; data: string }; result: void };
  resize_terminal: { args: { sessionId: string; cols: number; rows: number }; result: void };
  close_terminal: { args: { sessionId: string }; result: void };
  get_ai_status: { args: undefined; result: AiStatus };
  take_startup_target: {
    args: undefined;
    result: { workspacePath: string; fileRelativePath?: string | null } | null;
  };
  save_ai_config: { args: { config: AiConfig }; result: AiStatus };
  set_ai_api_key: { args: { provider: AiProviderKind; apiKey: string }; result: boolean };
  delete_ai_api_key: { args: { provider: AiProviderKind }; result: boolean };
  list_ollama_models: { args: { baseUrl: string }; result: string[] };
  ai_chat: { args: { messages: AiMessage[] }; result: AiChatResponse };
  ai_chat_stream: {
    args: { streamId: string; messages: AiMessage[]; fastMode: boolean };
    result: AiChatResponse;
  };
  agent_execute_tool: { args: { request: AgentToolRequest }; result: AgentToolExecutionResult };
  agent_list_pending: { args: undefined; result: PendingAgentAction[] };
  agent_approve_action: { args: { actionId: string }; result: PendingAgentAction };
  agent_reject_action: { args: { actionId: string }; result: PendingAgentAction };
  agent_get_audit_log: { args: undefined; result: AgentAuditEntry[] };
}

type CommandName = keyof NorythCommandContract;

function invokeCommand<K extends CommandName>(
  command: K,
  ...args: NorythCommandContract[K]["args"] extends undefined
    ? []
    : [NorythCommandContract[K]["args"]]
): Promise<NorythCommandContract[K]["result"]> {
  if (!isTauriRuntime()) {
    return Promise.reject(new Error(`Command "${command}" requires the NORYTH desktop runtime.`));
  }
  return invoke<NorythCommandContract[K]["result"]>(
    command,
    args[0] as Record<string, unknown> | undefined,
  );
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function isIpcError(err: unknown): err is IpcError {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    "message" in err &&
    typeof (err as { code: unknown }).code === "string" &&
    typeof (err as { message: unknown }).message === "string"
  );
}

export function formatIpcError(err: unknown): string {
  if (isIpcError(err)) {
    return `[${err.code}] ${err.message}`;
  }
  return err instanceof Error ? err.message : String(err);
}

export const norythApi = {
  async pickWorkspaceFolder(): Promise<string | null> {
    if (!isTauriRuntime()) {
      throw new Error("Native folder dialog requires the NORYTH desktop runtime.");
    }
    const selected = await open({
      directory: true,
      multiple: false,
      title: "Open Workspace Folder",
    });
    return typeof selected === "string" ? selected : null;
  },

  openWorkspace: (path: string) => invokeCommand("open_workspace", { path }),
  takeStartupTarget: () => invokeCommand("take_startup_target"),
  getWorkspaceInfo: () => invokeCommand("get_workspace_info"),
  listWorkspaceTree: (maxDepth = 6) => invokeCommand("list_workspace_tree", { maxDepth }),
  readFile: (relativePath: string) => invokeCommand("read_workspace_file", { relativePath }),
  writeFile: (relativePath: string, content: string) =>
    invokeCommand("write_workspace_file", { relativePath, content }),
  createFile: (relativePath: string) => invokeCommand("create_workspace_file", { relativePath }),
  createDir: (relativePath: string) => invokeCommand("create_workspace_dir", { relativePath }),
  renameEntry: (fromRelative: string, toRelative: string) =>
    invokeCommand("rename_workspace_entry", { fromRelative, toRelative }),
  deleteEntry: (relativePath: string) => invokeCommand("delete_workspace_entry", { relativePath }),
  searchText: (query: string, caseSensitive: boolean, maxResults = 200) =>
    invokeCommand("search_workspace_text", { query, caseSensitive, maxResults }),
  revealInExplorer: (relativePath: string) =>
    invokeCommand("reveal_in_explorer", { relativePath }),
  getSettings: () => invokeCommand("get_settings"),
  updateSettings: (settings: EditorSettings) => invokeCommand("update_settings", { settings }),
  listTerminalShells: () => invokeCommand("list_terminal_shells"),
  spawnTerminal: (cols: number, rows: number, shellId?: string) =>
    invokeCommand("spawn_terminal", { cols, rows, shellId }),
  writeTerminal: (sessionId: string, data: string) =>
    invokeCommand("write_terminal", { sessionId, data }),
  resizeTerminal: (sessionId: string, cols: number, rows: number) =>
    invokeCommand("resize_terminal", { sessionId, cols, rows }),
  closeTerminal: (sessionId: string) => invokeCommand("close_terminal", { sessionId }),
  getAiStatus: () => invokeCommand("get_ai_status"),
  saveAiConfig: (config: AiConfig) => invokeCommand("save_ai_config", { config }),
  setAiApiKey: (provider: AiProviderKind, apiKey: string) =>
    invokeCommand("set_ai_api_key", { provider, apiKey }),
  deleteAiApiKey: (provider: AiProviderKind) => invokeCommand("delete_ai_api_key", { provider }),
  listOllamaModels: (baseUrl: string) => invokeCommand("list_ollama_models", { baseUrl }),
  aiChat: (messages: AiMessage[]) => invokeCommand("ai_chat", { messages }),
  aiChatStream: (streamId: string, messages: AiMessage[], fastMode: boolean) =>
    invokeCommand("ai_chat_stream", { streamId, messages, fastMode }),
  agentExecuteTool: (request: AgentToolRequest) => invokeCommand("agent_execute_tool", { request }),
  agentListPending: () => invokeCommand("agent_list_pending"),
  agentApproveAction: (actionId: string) => invokeCommand("agent_approve_action", { actionId }),
  agentRejectAction: (actionId: string) => invokeCommand("agent_reject_action", { actionId }),
  agentGetAuditLog: () => invokeCommand("agent_get_audit_log"),
};
