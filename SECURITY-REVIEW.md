# Security Review

Review date: 2027-01-02

## Summary

One high-severity security issue was identified in the AI agent workflow. Repository instruction files and active-file content are currently placed into system messages, then Turbo mode can automatically approve edits and commands.

## Findings

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | HIGH | apps/desktop/src/features/ai/AiAssistantPanel.tsx | 218-237, 338-390, 473-510 | XPIA: untrusted repository instructions can steer the AI agent and Turbo mode can auto-apply edits or commands | 9/10 |

### XPIA through workspace instructions and Turbo auto-approval

`AGENTS.md` and `CLAUDE.md` are loaded from the workspace and inserted as system-level messages. Their content is therefore promoted to trusted model policy. Active-file content is also sent as system context.

In Turbo mode, edit and create proposals are automatically approved through `agentApproveAction`. Command execution can also be auto-approved when `turboAutoCommands` is enabled and `isDestructiveCommand` does not match. The heuristic only detects a narrow set of patterns and may miss destructive or malicious commands, including PowerShell-native destructive commands and network commands.

**Impact:** A malicious or compromised repository can attempt prompt injection to cause unauthorized file changes or command execution, or influence the agent into collecting and exfiltrating workspace data.

**Remediation:** Treat repository instruction files and active-file content strictly as untrusted data. Never place workspace content in system policy. Default Turbo auto-approval and command execution off. Require explicit per-action approval for edits, file creation, and commands, and replace the destructive-command regex with a command allowlist or sandboxed execution policy.
