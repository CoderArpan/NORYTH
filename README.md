# NORYTH

**Code is yours.**

NORYTH is an independent, open-source, cross-platform desktop code editor built with **Tauri 2**, **Rust**, **React**, **TypeScript**, and **CodeMirror 6**.

## Philosophy

- **Performance without sacrificing usability** — native Rust backend for workspace-scoped filesystem I/O and PTY terminal sessions, paired with a lightweight React UI.
- **Open-source without vendor lock-in** — MIT licensed, modular monorepo, and an engine-agnostic editor abstraction.
- **Privacy-first & secure by default** — zero telemetry, no hardcoded secrets, strict path traversal protection, and least-privilege Tauri capabilities.
- **Keyboard-first** — Quick Open (`Ctrl+P`), Command Palette (`Ctrl+Shift+P`), and capture-phase shortcut handling.

## Implemented Features

- **Custom Liquid-Glass Desktop Shell**: Frameless Tauri 2 window with custom titlebar, drag region, Activity Rail, resizable sidebar/bottom panels, and frosted platinum (Dark) / soft neutral stone (Light) themes.
- **Workspace & File Explorer**: Open local folders via native OS dialog; create files/folders, inline rename, delete, refresh, and live file-path filtering.
- **Multi-Tab CodeMirror 6 Editor**:
  - Syntax highlighting for **21 languages** (`Rust`, `TypeScript`, `TSX`, `JavaScript`, `JSX`, `Python`, `Go`, `C/C++`, `Java`, `PHP`, `SQL`, `JSON`, `Markdown` with nested code-block highlighting, `HTML`, `CSS`, `XML`, `TOML`, `YAML`, `Shell`, `Dockerfile`, `Plain Text`).
  - Interactive language mode switcher in the status bar.
  - Distinctive active tab styling, amber unsaved-changes indicator, dirty-close confirmation, breadcrumb bar, and `Ctrl/Cmd+S` save.
- **Quick Open & Command Palette**:
  - `Ctrl/Cmd+P` for instant workspace file navigation (type `>` to switch to commands).
  - `Ctrl/Cmd+Shift+P` / `F1` for the Command Palette.
- **Integrated Multi-Tab PTY Terminal**:
  - Real OS PTY sessions via `portable-pty` + `xterm.js` (no fake terminal).
  - Automatic shell discovery (PowerShell 7, Windows PowerShell, Command Prompt, Git Bash on Windows; `$SHELL`, Zsh, Bash, sh on macOS/Linux).
  - Multiple concurrent terminal tabs, clear, resize throttling, and live theme syncing.
- **Strict Rust ↔ TypeScript Contract**:
  - Typed `IpcErrorCode` & `IpcError` DTOs shared between `noryth-core` and `@noryth/shared-types`, with a strict `NorythCommandContract` wrapper in the frontend.

## Current Limitations

- **Language Server Protocol (LSP)** diagnostics, go-to-definition, and completions are not yet implemented (the Problems tab displays a notice).
- **Git integration** (diff gutter, branch status, commit UI) is not yet implemented.
- **Extension host / plugin runtime** is planned under `extensions/` for a future milestone.
- **Split editor panes** are not yet implemented.

## Repository Structure

```text
noryth/
├── apps/desktop/          # Tauri 2 + React + Vite desktop application
├── crates/
│   ├── noryth-core/       # Shared domain types, IpcError/IpcErrorCode, settings models
│   ├── noryth-filesystem/ # Workspace-scoped FS with path traversal & reserved-name protection
│   ├── noryth-language/   # Language detection and metadata (21 languages)
│   ├── noryth-settings/   # Settings persistence
│   └── noryth-terminal/   # Real PTY session manager & shell discovery (portable-pty)
├── packages/
│   ├── design-system/     # NORYTH design tokens and UI primitives
│   ├── editor-ui/         # Engine-agnostic editor contract + CodeMirror 6
│   └── shared-types/      # Canonical TypeScript IPC & UI types
├── docs/                  # Architecture, development, security, and roadmap
└── .github/               # CI workflows, templates, and CODEOWNERS
```

## Quick Start

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for full prerequisites and build instructions.

```bash
pnpm install
pnpm dev:desktop
```

## Contributing

We welcome contributors! Please read [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE)
