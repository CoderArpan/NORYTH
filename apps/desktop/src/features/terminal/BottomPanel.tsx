import { X } from "lucide-react";
import type { BottomPanelTab } from "@noryth/shared-types";
import { useWorkbenchStore } from "../../stores/workbenchStore";
import { IntegratedTerminal } from "./IntegratedTerminal";

const TABS: { id: BottomPanelTab; label: string }[] = [
  { id: "problems", label: "Problems" },
  { id: "output", label: "Output" },
  { id: "terminal", label: "Terminal" },
];

export function BottomPanel() {
  const { bottomPanelTab, setBottomPanelTab, setBottomPanelVisible, outputLogs } =
    useWorkbenchStore();

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-[var(--noryth-border-subtle)] px-3">
        <div className="flex items-center gap-4">
          {TABS.map((tab) => {
            const active = bottomPanelTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBottomPanelTab(tab.id)}
                className={`h-8 border-b-2 text-[11px] font-medium uppercase tracking-wider transition-colors ${
                  active
                    ? "border-[var(--noryth-accent)] text-[var(--noryth-text-primary)]"
                    : "border-transparent text-[var(--noryth-text-muted)] hover:text-[var(--noryth-text-secondary)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Close Panel"
          onClick={() => setBottomPanelVisible(false)}
          className="rounded p-1 text-[var(--noryth-text-muted)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="min-h-0 flex-1">
        {bottomPanelTab === "terminal" && <IntegratedTerminal />}
        {bottomPanelTab === "problems" && (
          <div className="p-3 text-xs text-[var(--noryth-text-muted)]">
            No diagnostics reported. Language server diagnostics are planned for a future milestone.
          </div>
        )}
        {bottomPanelTab === "output" && (
          <div className="h-full overflow-y-auto p-3 font-mono text-xs text-[var(--noryth-text-secondary)]">
            {outputLogs.map((line, idx) => (
              <div key={idx} className="leading-5">
                {line}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
