import { useEffect, useRef, useState, type ReactNode } from "react";
import { useWorkbenchStore } from "../stores/workbenchStore";

interface WorkbenchLayoutProps {
  titleBar: ReactNode;
  activityRail: ReactNode;
  sidebar: ReactNode;
  editor: ReactNode;
  bottomPanel: ReactNode;
  statusBar: ReactNode;
}

export function WorkbenchLayout({
  titleBar,
  activityRail,
  sidebar,
  editor,
  bottomPanel,
  statusBar,
}: WorkbenchLayoutProps) {
  const { sidebarVisible, bottomPanelVisible, errorBanner, clearError } = useWorkbenchStore();
  const [sidebarWidth, setSidebarWidth] = useState(260);
  const [bottomHeight, setBottomHeight] = useState(220);
  const draggingRef = useRef<"sidebar" | "bottom" | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.();
    };
  }, []);

  const startSidebarResize = () => {
    dragCleanupRef.current?.();
    draggingRef.current = "sidebar";
    const onMove = (e: MouseEvent) => {
      if (draggingRef.current === "sidebar") {
        setSidebarWidth(Math.min(520, Math.max(180, e.clientX - 44)));
      }
    };
    const cleanup = () => {
      draggingRef.current = null;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", cleanup);
      dragCleanupRef.current = null;
    };
    dragCleanupRef.current = cleanup;
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", cleanup);
  };

  const startBottomResize = () => {
    dragCleanupRef.current?.();
    draggingRef.current = "bottom";
    const onMove = (e: MouseEvent) => {
      if (draggingRef.current === "bottom") {
        const next = window.innerHeight - e.clientY - 24;
        setBottomHeight(Math.min(500, Math.max(120, next)));
      }
    };
    const cleanup = () => {
      draggingRef.current = null;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", cleanup);
      dragCleanupRef.current = null;
    };
    dragCleanupRef.current = cleanup;
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", cleanup);
  };

  return (
    <div className="noryth-ambient-canvas flex h-screen w-screen flex-col overflow-hidden bg-[var(--noryth-bg-canvas)] text-[var(--noryth-text-primary)]">
      {titleBar}

      {errorBanner && (
        <div className="flex items-center justify-between border-b border-[rgba(244,63,94,0.3)] bg-[rgba(244,63,94,0.12)] px-3 py-1.5 text-xs text-[var(--noryth-danger)]">
          <span>{errorBanner}</span>
          <button type="button" onClick={clearError} className="underline hover:opacity-80">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {activityRail}

        {sidebarVisible && (
          <>
            <aside
              style={{ width: sidebarWidth }}
              className="noryth-glass flex h-full shrink-0 flex-col border-r border-[var(--noryth-border-subtle)] transition-[width] duration-75"
            >
              {sidebar}
            </aside>
            <div
              role="separator"
              aria-orientation="vertical"
              onMouseDown={startSidebarResize}
              className="w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--noryth-accent)]"
            />
          </>
        )}

        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="min-h-0 flex-1 overflow-hidden">{editor}</div>

          {bottomPanelVisible && (
            <>
              <div
                role="separator"
                aria-orientation="horizontal"
                onMouseDown={startBottomResize}
                className="h-1 shrink-0 cursor-row-resize border-t border-[var(--noryth-border-subtle)] bg-transparent transition-colors hover:bg-[var(--noryth-accent)]"
              />
              <section
                style={{ height: bottomHeight }}
                className="noryth-glass flex shrink-0 flex-col"
              >
                {bottomPanel}
              </section>
            </>
          )}
        </main>
      </div>

      {statusBar}
    </div>
  );
}
