# NORYTH Roadmap

## Phase 1: Foundation (Current)
- Modular Rust + pnpm monorepo
- Tauri 2 custom frameless window
- Workspace-scoped file explorer (open, create, rename, delete)
- Multi-tab CodeMirror 6 editor with syntax highlighting and save
- Dark & Light themes
- Resizable panels
- Keyboard shortcut infrastructure & Command Palette
- Integrated PTY terminal (`portable-pty` + `xterm.js`)
- CI/CD workflows & contributor documentation

## Phase 2: Developer Workflow
- Quick Open (`Ctrl/Cmd+P`) file finder
- Workspace-wide text search (`ripgrep`-backed Rust crate)
- Git status & inline diff indicators
- Split editor panes

## Phase 3: Language Intelligence & Extensibility
- Language Server Protocol (LSP) client crate for diagnostics, hover, and completions
- Extension API & sandboxed plugin architecture (`extensions/`)
- Custom keymap configuration & settings UI
