# NORYTH Architecture

## Core Principles

1. **Clear Frontend/Backend Boundary**: The React frontend never accesses the OS filesystem or spawns processes directly. All privileged operations pass through typed Tauri 2 IPC commands in `apps/desktop/src-tauri/src/commands/`.
2. **Modular Rust Workspace**: Domain logic lives in independent crates (`crates/noryth-*`) with explicit `NorythError` types and unit tests, decoupled from Tauri's runtime.
3. **Editor Engine Abstraction**: `packages/editor-ui` defines `NorythEditorProps` as the boundary between the workbench and the editor implementation (`CodeMirrorEditor`). Replacing CodeMirror 6 in the future does not require rewriting tab management, file I/O, or keybindings.

## Data Flow

```text
React UI (apps/desktop/src)
  ├── WorkbenchStore (Zustand) ──► norythApi (Tauri invoke)
  │                                  │
  │                                  ▼
  │                        Tauri Commands (src-tauri)
  │                          ├── WorkspaceState ─► noryth-filesystem
  │                          ├── SettingsState  ─► noryth-settings
  │                          └── TerminalState  ─► noryth-terminal (portable-pty)
  │
  └── xterm.js ◄── Tauri Events ("terminal-output", "terminal-exit")
```

## Security Model

- **Workspace-Scoped Paths**: After `open_workspace`, all file operations accept only relative paths. `WorkspaceFs` canonicalizes paths and rejects `..`, absolute paths, drive prefixes, and symlinks escaping the workspace root.
- **Least-Privilege Capabilities**: `src-tauri/capabilities/default.json` grants only window controls and native open/save dialogs—no `fs` or `shell` plugin permissions are exposed to the webview.
- **File Size Guard**: Files larger than 10 MiB are rejected by `noryth-filesystem` to prevent UI freezes.
