# NORYTH Roadmap

## Phase 1: Foundation (`0.1.0-alpha` — Current)
- Modular Rust + pnpm monorepo
- Tauri 2 custom frameless window with liquid-glass Dark & soft-neutral Light themes
- Workspace-scoped file explorer (open, create, rename, delete, bounded reads, symlink checks)
- Multi-tab CodeMirror 6 editor with 21-language syntax highlighting & status-bar switcher
- Quick Open (`Ctrl+P`) & Command Palette (`Ctrl+Shift+P`)
- Multi-tab, multi-shell PTY terminal (`portable-pty` + `xterm.js`) with process reaping
- CI/CD workflows & contributor documentation

## Phase 2: Hardening & Core Developer Workflow
1. **Filesystem & Security Hardening**: Handle-based race-resistant operations, bounded reads, expanded security & fuzz tests.
2. **Benchmark Suite**: Reproducible measurements for cold startup, 10K-file scan, 1 MB file open, memory, multi-PTY, and search.
3. **Workspace Search**: Rust + `ripgrep`-backed text search for large repositories.
4. **Git Integration**: Branch status, inline diff gutter, and file change indicators.

## Phase 3: Language Intelligence, Extensibility & Release Engineering
- **Language Server Protocol (LSP)**: Diagnostics, autocomplete, and go-to-definition.
- **Extension API**: Proper permissions, lifecycle management, and sandboxing under `extensions/`.
- **Release Engineering**: Dedicated release workflows for Windows (MSI/NSIS), macOS (DMG), and Linux packages, auto-update strategy, and signed releases.
