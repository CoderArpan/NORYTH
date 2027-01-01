# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in NORYTH, please **do not** open a public GitHub issue.
Instead, report it privately via GitHub Security Advisories or contact the maintainers directly.

## Security Design

- **No unrestricted filesystem access**: The frontend cannot read or write arbitrary OS paths. All file operations are scoped to the user-selected workspace directory and validated against path traversal and symlink escapes in `noryth-filesystem`.
- **No unrestricted shell execution**: The frontend cannot execute arbitrary OS commands. The integrated terminal spawns an interactive user-controlled PTY session via `noryth-terminal` (`portable-pty`).
- **Strict Tauri Capabilities**: `apps/desktop/src-tauri/capabilities/default.json` enables only window management and native file/folder dialogs.
- **Content Security Policy**: Configured in `apps/desktop/src-tauri/tauri.conf.json`.
