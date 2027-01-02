export type ThemeMode =
  | "dark"
  | "midnight"
  | "nord"
  | "forest"
  | "amber"
  | "catppuccin"
  | "rose"
  | "dracula"
  | "gruvbox"
  | "solarized"
  | "kanagawa"
  | "everforest"
  | "monokai"
  | "zenburn"
  | "vesper"
  | "graphite"
  | "tokyonight"
  | "ayu"
  | "palenight"
  | "onedark"
  | "githubdark"
  | "nightowl"
  | "cobalt"
  | "moonlight"
  | "oxocarbon"
  | "poimandres"
  | "horizon"
  | "sonokai"
  | "iceberg"
  | "material"
  | "kimbie"
  | "copper"
  | "light"
  | "paper"
  | "alabaster"
  | "latte"
  | "solarlight"
  | "eink";

export type LanguageId =
  | "rust"
  | "typescript"
  | "tsx"
  | "javascript"
  | "jsx"
  | "python"
  | "go"
  | "cpp"
  | "java"
  | "csharp"
  | "kotlin"
  | "scala"
  | "dart"
  | "objectivec"
  | "swift"
  | "ruby"
  | "lua"
  | "perl"
  | "r"
  | "haskell"
  | "clojure"
  | "erlang"
  | "julia"
  | "groovy"
  | "php"
  | "sql"
  | "json"
  | "markdown"
  | "html"
  | "css"
  | "xml"
  | "toml"
  | "yaml"
  | "shell"
  | "powershell"
  | "dockerfile"
  | "cmake"
  | "protobuf"
  | "properties"
  | "diff"
  | "nginx"
  | "latex"
  | "plaintext";

export type IconPackId =
  | "noryth"
  | "minimal"
  | "symbols"
  | "vivid"
  | "pastel"
  | "nordic"
  | "amber"
  | "blueprint"
  | "terminal"
  | "outline"
  | "duotone"
  | "brutalist"
  | "pill"
  | "eink"
  | "ocean"
  | "autumn";

export interface EditorSettings {
  theme: ThemeMode;
  iconPack: IconPackId;
  fontSize: number;
  tabSize: number;
  wordWrap: boolean;
  lineNumbers: boolean;
  insertSpaces: boolean;
  autoSave: boolean;
}

export interface FileNode {
  name: string;
  path: string;
  isDir: boolean;
  children: FileNode[] | null;
}

export interface FileDocument {
  path: string;
  name: string;
  content: string;
  language: LanguageId;
  sizeBytes: number;
}

export interface WorkspaceInfo {
  name: string;
  rootPath: string;
}

export interface ShellProfile {
  id: string;
  label: string;
  program: string;
}

export interface TerminalSessionInfo {
  id: string;
  shell: string;
  cwd: string;
}

export type IpcErrorCode =
  | "INVALID_PATH"
  | "PATH_TRAVERSAL"
  | "NOT_FOUND"
  | "ALREADY_EXISTS"
  | "PERMISSION_DENIED"
  | "FILE_TOO_LARGE"
  | "INVALID_UTF8"
  | "INVALID_INPUT"
  | "TERMINAL_ERROR"
  | "AI_ERROR"
  | "SETTINGS_ERROR"
  | "IO_ERROR";

export interface IpcError {
  code: IpcErrorCode;
  message: string;
}

export interface TerminalOutputEvent {
  sessionId: string;
  data: string;
}

export interface TerminalExitEvent {
  sessionId: string;
}

export interface EditorTab {
  path: string;
  name: string;
  language: LanguageId;
  content: string;
  savedContent: string;
  isDirty: boolean;
  cursorLine: number;
  cursorColumn: number;
}

export type BottomPanelTab = "terminal" | "problems" | "output";

export type SidebarView = "explorer" | "search" | "git" | "ai" | "settings";

export interface CommandItem {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  action: () => void | Promise<void>;
}

export interface DiagnosticItem {
  id: string;
  severity: "error" | "warning" | "info";
  message: string;
  file?: string;
  line?: number;
}

export interface SearchMatch {
  path: string;
  line: number;
  column: number;
  lineText: string;
}

export interface SearchResult {
  matches: SearchMatch[];
  filesSearched: number;
  truncated: boolean;
}

export type AiProviderKind =
  | "ollama"
  | "openAiCompatible"
  | "anthropic"
  | "gemini"
  | "antigravity";

export interface AiConfig {
  provider: AiProviderKind;
  baseUrl: string;
  model: string;
  temperature: number;
}

export interface AiStatus {
  config: AiConfig;
  hasApiKey: boolean;
}

export type AiRole = "system" | "user" | "assistant";

export interface AiMessage {
  role: AiRole;
  content: string;
}

export interface AiChatResponse {
  content: string;
  model: string;
  provider: AiProviderKind;
}

export interface AiStreamChunkEvent {
  streamId: string;
  delta: string;
}

export type AgentToolRequest =
  | { tool: "readFile"; relativePath: string }
  | { tool: "listFiles"; maxDepth?: number }
  | { tool: "searchText"; query: string; caseSensitive: boolean }
  | { tool: "getFileInfo"; relativePath: string }
  | { tool: "proposeEdit"; relativePath: string; newContent: string; summary: string }
  | { tool: "createFile"; relativePath: string; content: string }
  | { tool: "renameEntry"; fromRelative: string; toRelative: string }
  | { tool: "deleteEntry"; relativePath: string }
  | { tool: "gitStatus" }
  | { tool: "gitDiff"; relativePath?: string; staged?: boolean }
  | { tool: "gitLog"; limit?: number }
  | { tool: "gitBranches" }
  | { tool: "runCommand"; command: string }
  | { tool: "listTools"; category?: string };

export type PendingActionStatus = "pending" | "approved" | "rejected";

export type PendingActionPayload =
  | {
      kind: "editProposal";
      relativePath: string;
      originalContent: string;
      originalHash: string;
      proposedContent: string;
      summary: string;
    }
  | {
      kind: "createProposal";
      relativePath: string;
      content: string;
    }
  | {
      kind: "renameProposal";
      fromRelative: string;
      toRelative: string;
    }
  | {
      kind: "deleteProposal";
      relativePath: string;
    }
  | {
      kind: "commandExecution";
      command: string;
    };

export interface CommandExecutionOutput {
  exitCode: number;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

export interface PendingAgentAction {
  id: string;
  status: PendingActionStatus;
  createdAtMs: number;
  workspaceRoot: string;
  workspaceName: string;
  payload: PendingActionPayload;
  executionOutput?: CommandExecutionOutput | null;
}

export type AuditOutcome = "allowed" | "blocked" | "pendingApproval" | "approved" | "rejected";

export interface AgentAuditEntry {
  id: string;
  timestampMs: number;
  tool: string;
  outcome: AuditOutcome;
  detail: string;
}

export type AgentToolExecutionResult =
  | { status: "completed"; output: unknown }
  | { status: "requiresApproval"; action: PendingAgentAction };
