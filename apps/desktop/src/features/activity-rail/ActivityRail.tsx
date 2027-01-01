import { Files, Search, Settings, Sparkles, Terminal } from "lucide-react";
import type { SidebarView } from "@noryth/shared-types";
import { useWorkbenchStore } from "../../stores/workbenchStore";

interface RailItem {
  id: SidebarView;
  label: string;
  icon: typeof Files;
}

const RAIL_ITEMS: RailItem[] = [
  { id: "explorer", label: "Explorer (Ctrl+B)", icon: Files },
  { id: "search", label: "File Filter", icon: Search },
  { id: "ai", label: "NORYTH AI (Ctrl+Shift+A)", icon: Sparkles },
  { id: "settings", label: "Settings", icon: Settings },
];

export function ActivityRail() {
  const { sidebarVisible, sidebarView, setSidebarView, toggleBottomPanel, bottomPanelVisible } =
    useWorkbenchStore();

  return (
    <nav
      aria-label="Workspace Navigation"
      className="noryth-glass flex w-11 shrink-0 flex-col items-center justify-between border-r border-[var(--noryth-border-subtle)] py-2 select-none"
    >
      <div className="flex flex-col items-center gap-1.5">
        {RAIL_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = sidebarVisible && sidebarView === id;
          return (
            <button
              key={id}
              type="button"
              title={label}
              aria-label={label}
              onClick={() => setSidebarView(id)}
              className={`relative flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                active
                  ? "bg-[var(--noryth-accent-muted)] text-[var(--noryth-accent)]"
                  : "text-[var(--noryth-text-muted)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
              }`}
            >
              {active && (
                <span className="absolute -left-1.5 h-4 w-0.5 rounded-r bg-[var(--noryth-accent)]" />
              )}
              <Icon className="h-4 w-4" />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        title="Toggle Terminal (Ctrl+J)"
        aria-label="Toggle Terminal"
        onClick={() => toggleBottomPanel("terminal")}
        className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
          bottomPanelVisible
            ? "text-[var(--noryth-accent)] hover:bg-[var(--noryth-bg-hover)]"
            : "text-[var(--noryth-text-muted)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
        }`}
      >
        <Terminal className="h-4 w-4" />
      </button>
    </nav>
  );
}
