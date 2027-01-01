import { useCallback, useEffect, useState } from "react";
import { Check, FileDiff, ShieldCheck, Terminal, X } from "lucide-react";
import type { AgentAuditEntry, PendingAgentAction } from "@noryth/shared-types";
import { Button } from "@noryth/design-system";
import { formatIpcError, isTauriRuntime, norythApi } from "../../services/ipc";
import { useWorkbenchStore } from "../../stores/workbenchStore";

export function AgentSandboxDrawer({ refreshTrigger = 0 }: { refreshTrigger?: number }) {
  const { refreshTree, reloadOpenTab, closeTab, appendOutput, setAiMessages } =
    useWorkbenchStore();
  const [pending, setPending] = useState<PendingAgentAction[]>([]);
  const [audit, setAudit] = useState<AgentAuditEntry[]>([]);
  const [showAudit, setShowAudit] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!isTauriRuntime()) return;
    try {
      const [p, a] = await Promise.all([
        norythApi.agentListPending(),
        norythApi.agentGetAuditLog(),
      ]);
      setPending(p);
      setAudit(a.slice(-15).reverse());
    } catch (err) {
      setError(formatIpcError(err));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload, refreshTrigger]);

  const handleApprove = async (action: PendingAgentAction) => {
    setError(null);
    try {
      const approved = await norythApi.agentApproveAction(action.id);
      if (approved.payload.kind === "editProposal") {
        appendOutput(`Agent edit approved & applied: ${approved.payload.relativePath}`);
        await refreshTree();
        await reloadOpenTab(approved.payload.relativePath);
      } else if (approved.payload.kind === "renameProposal") {
        appendOutput(
          `Agent rename approved: ${approved.payload.fromRelative} -> ${approved.payload.toRelative}`,
        );
        await refreshTree();
      } else if (approved.payload.kind === "deleteProposal") {
        appendOutput(`Agent delete approved: ${approved.payload.relativePath}`);
        closeTab(approved.payload.relativePath);
        await refreshTree();
      } else {
        const exec = approved.executionOutput;
        const summary = exec
          ? `Command "${approved.payload.command}" exited (${exec.exitCode}):\n${exec.stdout || exec.stderr || "(no output)"}`
          : `Agent command approved: ${approved.payload.command}`;
        appendOutput(summary);
        setAiMessages((prev) => [...prev, { role: "assistant", content: summary }]);
      }
      await reload();
    } catch (err) {
      setError(formatIpcError(err));
    }
  };

  const handleReject = async (actionId: string) => {
    setError(null);
    try {
      await norythApi.agentRejectAction(actionId);
      await reload();
    } catch (err) {
      setError(formatIpcError(err));
    }
  };

  return (
    <div
      className={`border-b px-3 py-2.5 text-xs transition-colors ${
        pending.length > 0
          ? "border-[rgba(251,191,36,0.45)] bg-[rgba(251,191,36,0.07)]"
          : "border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)]"
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--noryth-text-secondary)]">
          <ShieldCheck
            className={`h-3.5 w-3.5 ${
              pending.length > 0 ? "text-[var(--noryth-warning)]" : "text-[var(--noryth-success)]"
            }`}
          />
          {pending.length > 0 ? (
            <span className="font-semibold text-[var(--noryth-warning)]">
              {pending.length} Action{pending.length === 1 ? "" : "s"} Awaiting Approval
            </span>
          ) : (
            <span>Sandbox (Idle)</span>
          )}
        </span>
        <button
          type="button"
          onClick={() => {
            setShowAudit((v) => !v);
            void reload();
          }}
          className="text-[10px] text-[var(--noryth-text-muted)] hover:text-[var(--noryth-text-primary)]"
        >
          {showAudit ? "Hide Audit" : "Audit Log"}
        </button>
      </div>

      {error && <div className="mt-1.5 text-[11px] text-[var(--noryth-danger)]">{error}</div>}

      {pending.length > 0 && (
        <div className="mt-2 space-y-2">
          {pending.map((action) => (
            <div
              key={action.id}
              className="noryth-fade-slide rounded-md border border-[var(--noryth-border-strong)] bg-[var(--noryth-bg-elevated)] p-2"
            >
              {action.payload.kind === "editProposal" ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-medium text-[var(--noryth-text-primary)]">
                    <FileDiff className="h-3.5 w-3.5 text-[var(--noryth-warning)]" />
                    <span className="truncate">{action.payload.relativePath}</span>
                  </div>
                  <p className="text-[11px] text-[var(--noryth-text-muted)]">
                    {action.payload.summary}
                  </p>
                </div>
              ) : action.payload.kind === "renameProposal" ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-medium text-[var(--noryth-text-primary)]">
                    <FileDiff className="h-3.5 w-3.5 text-[var(--noryth-warning)]" />
                    <span>Rename Entry</span>
                  </div>
                  <p className="truncate text-[11px] text-[var(--noryth-text-muted)]">
                    {action.payload.fromRelative} → {action.payload.toRelative}
                  </p>
                </div>
              ) : action.payload.kind === "deleteProposal" ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-medium text-[var(--noryth-danger)]">
                    <X className="h-3.5 w-3.5" />
                    <span>Delete Entry</span>
                  </div>
                  <p className="truncate text-[11px] text-[var(--noryth-text-muted)]">
                    {action.payload.relativePath}
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-medium text-[var(--noryth-text-primary)]">
                    <Terminal className="h-3.5 w-3.5 text-[var(--noryth-warning)]" />
                    <span>Run Command</span>
                  </div>
                  <code className="block rounded bg-[var(--noryth-bg-canvas)] px-2 py-1 font-mono text-[11px] text-[var(--noryth-text-secondary)]">
                    {action.payload.command}
                  </code>
                </div>
              )}

              <div className="mt-2 flex items-center gap-1.5">
                <Button size="sm" variant="primary" onClick={() => void handleApprove(action)}>
                  <Check className="h-3 w-3" />
                  Approve
                </Button>
                <Button size="sm" variant="danger" onClick={() => void handleReject(action.id)}>
                  <X className="h-3 w-3" />
                  Reject
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showAudit && (
        <div className="mt-2 max-h-32 space-y-1 overflow-y-auto border-t border-[var(--noryth-border-subtle)] pt-2 font-mono text-[10px]">
          {audit.length === 0 ? (
            <div className="text-[var(--noryth-text-muted)]">No agent tool calls yet.</div>
          ) : (
            audit.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-2">
                <span className="truncate text-[var(--noryth-text-secondary)]">
                  [{entry.tool}] {entry.detail}
                </span>
                <span className="shrink-0 text-[var(--noryth-text-muted)]">{entry.outcome}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
