import { useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { ChevronDown, Plus, RotateCw, TerminalSquare, Trash2, X } from "lucide-react";
import type {
  ShellProfile,
  TerminalExitEvent,
  TerminalOutputEvent,
  ThemeMode,
} from "@noryth/shared-types";
import { Button } from "@noryth/design-system";
import { formatIpcError, isTauriRuntime, norythApi } from "../../services/ipc";
import { useWorkbenchStore } from "../../stores/workbenchStore";
import { NORYTH_THEMES } from "../settings/themes";

interface TerminalTabEntry {
  clientId: string;
  label: string;
  shellId?: string;
}

function terminalTheme(theme: ThemeMode) {
  const meta = NORYTH_THEMES.find((t) => t.id === theme) ?? NORYTH_THEMES[0];
  return {
    background: meta.swatches.canvas,
    foreground: meta.swatches.text,
    cursor: meta.swatches.accent,
    cursorAccent: meta.swatches.canvas,
    selectionBackground: meta.isDark ? "rgba(255, 255, 255, 0.16)" : "rgba(15, 23, 42, 0.16)",
  };
}

interface TerminalInstanceProps {
  tab: TerminalTabEntry;
  active: boolean;
  clearSignal: number;
}

function TerminalInstance({ tab, active, clearSignal }: TerminalInstanceProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const termRef = useRef<XTerm | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const [exited, setExited] = useState(false);
  const [sessionNonce, setSessionNonce] = useState(0);
  const theme = useWorkbenchStore((s) => s.settings.theme);

  useEffect(() => {
    if (termRef.current) {
      termRef.current.options.theme = terminalTheme(theme);
    }
  }, [theme]);

  useEffect(() => {
    if (clearSignal > 0 && termRef.current) {
      termRef.current.clear();
    }
  }, [clearSignal]);

  useEffect(() => {
    if (!active) return;
    const host = containerRef.current;
    const fit = fitRef.current;
    const term = termRef.current;
    if (!host || !fit || !term || host.clientWidth === 0 || host.clientHeight === 0) return;
    const raf = requestAnimationFrame(() => {
      fit.fit();
      if (sessionIdRef.current) {
        void norythApi.resizeTerminal(sessionIdRef.current, term.cols, term.rows);
      }
      term.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [active]);

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;

    const term = new XTerm({
      cursorBlink: true,
      cursorStyle: "bar",
      fontSize: 13,
      fontFamily: "var(--noryth-font-mono)",
      theme: terminalTheme(useWorkbenchStore.getState().settings.theme),
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(host);
    if (host.clientWidth > 0 && host.clientHeight > 0) {
      fit.fit();
    }

    termRef.current = term;
    fitRef.current = fit;
    setExited(false);

    if (!isTauriRuntime()) {
      term.writeln("NORYTH Terminal requires the desktop Tauri runtime (PTY backend).");
      return () => {
        termRef.current = null;
        fitRef.current = null;
        term.dispose();
      };
    }

    let disposed = false;
    let rafId: number | null = null;
    let unlistenOut: (() => void) | null = null;
    let unlistenExit: (() => void) | null = null;

    const init = async () => {
      try {
        const [outFn, exitFn] = await Promise.all([
          listen<TerminalOutputEvent>("terminal-output", (event) => {
            if (!disposed && event.payload.sessionId === sessionIdRef.current) {
              term.write(event.payload.data);
            }
          }),
          listen<TerminalExitEvent>("terminal-exit", (event) => {
            if (!disposed && event.payload.sessionId === sessionIdRef.current) {
              setExited(true);
              term.writeln("\r\n[Process exited]");
            }
          }),
        ]);

        if (disposed) {
          outFn();
          exitFn();
          return;
        }
        unlistenOut = outFn;
        unlistenExit = exitFn;

        const info = await norythApi.spawnTerminal(term.cols || 80, term.rows || 24, tab.shellId);
        if (disposed) {
          void norythApi.closeTerminal(info.id);
          return;
        }
        sessionIdRef.current = info.id;
      } catch (err) {
        if (!disposed) {
          term.writeln(`Failed to start terminal: ${formatIpcError(err)}`);
        }
      }
    };

    void init();

    const dataDisp = term.onData((data) => {
      if (sessionIdRef.current) {
        void norythApi.writeTerminal(sessionIdRef.current, data);
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (disposed || host.clientWidth === 0 || host.clientHeight === 0) return;
        fit.fit();
        if (sessionIdRef.current) {
          void norythApi.resizeTerminal(sessionIdRef.current, term.cols, term.rows);
        }
      });
    });
    resizeObserver.observe(host);

    return () => {
      disposed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      dataDisp.dispose();
      unlistenOut?.();
      unlistenExit?.();
      if (sessionIdRef.current) {
        void norythApi.closeTerminal(sessionIdRef.current);
        sessionIdRef.current = null;
      }
      termRef.current = null;
      fitRef.current = null;
      term.dispose();
    };
  }, [sessionNonce, tab.shellId]);

  return (
    <div className={active ? "relative h-full w-full" : "hidden"}>
      {exited && (
        <div className="noryth-fade-slide absolute right-3 top-2 z-10">
          <Button size="sm" variant="primary" onClick={() => setSessionNonce((n) => n + 1)}>
            <RotateCw className="h-3 w-3" />
            Restart Shell
          </Button>
        </div>
      )}
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}

export function IntegratedTerminal() {
  const [shells, setShells] = useState<ShellProfile[]>([]);
  const [tabs, setTabs] = useState<TerminalTabEntry[]>([
    { clientId: "term-1", label: "Terminal" },
  ]);
  const [activeId, setActiveId] = useState("term-1");
  const [shellMenuOpen, setShellMenuOpen] = useState(false);
  const [clearSignals, setClearSignals] = useState<Record<string, number>>({});
  const nextCounter = useRef(2);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let cancelled = false;
    norythApi
      .listTerminalShells()
      .then((list) => {
        if (!cancelled) {
          setShells(list);
          if (list.length > 0) {
            setTabs((prev) =>
              prev.map((t, i) => (i === 0 && !t.shellId ? { ...t, label: list[0].label } : t)),
            );
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const addTab = (profile?: ShellProfile) => {
    const id = `term-${nextCounter.current++}`;
    const label = profile?.label ?? shells[0]?.label ?? "Terminal";
    setTabs((prev) => [...prev, { clientId: id, label, shellId: profile?.id }]);
    setActiveId(id);
    setShellMenuOpen(false);
  };

  const closeTab = (clientId: string) => {
    setTabs((prev) => {
      if (prev.length <= 1) return prev;
      const idx = prev.findIndex((t) => t.clientId === clientId);
      const next = prev.filter((t) => t.clientId !== clientId);
      if (activeId === clientId) {
        setActiveId(next[Math.min(idx, next.length - 1)].clientId);
      }
      return next;
    });
  };

  return (
    <div className="flex h-full flex-col bg-[var(--noryth-bg-canvas)]">
      <div className="noryth-glass relative z-20 flex h-7 shrink-0 items-center justify-between border-b border-[var(--noryth-border-subtle)] px-2 text-xs select-none">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = tab.clientId === activeId;
            return (
              <div
                key={tab.clientId}
                onClick={() => setActiveId(tab.clientId)}
                className={`group flex h-5.5 shrink-0 cursor-pointer items-center gap-1.5 rounded px-2 text-[11px] transition-colors ${
                  isActive
                    ? "bg-[var(--noryth-accent-muted)] text-[var(--noryth-text-primary)]"
                    : "text-[var(--noryth-text-muted)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-secondary)]"
                }`}
              >
                <TerminalSquare className="h-3 w-3 shrink-0" />
                <span className="truncate">{tab.label}</span>
                {tabs.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Close ${tab.label}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(tab.clientId);
                    }}
                    className="rounded p-0.5 opacity-60 hover:bg-[var(--noryth-bg-active)] hover:opacity-100"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="relative flex items-center gap-1">
          <button
            type="button"
            title="New Terminal"
            onClick={() => addTab()}
            className="rounded p-1 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>

          {shells.length > 0 && (
            <button
              type="button"
              title="Select Shell Profile"
              onClick={() => setShellMenuOpen((v) => !v)}
              className="rounded p-1 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            title="Clear Terminal"
            onClick={() =>
              setClearSignals((prev) => ({
                ...prev,
                [activeId]: (prev[activeId] ?? 0) + 1,
              }))
            }
            className="rounded p-1 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>

          {shellMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShellMenuOpen(false)}
              />
              <div className="noryth-glass-elevated noryth-modal-in absolute bottom-full right-0 z-50 mb-1.5 min-w-48 rounded-lg border border-[var(--noryth-border-strong)] p-1">
                {shells.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => addTab(s)}
                    className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs text-[var(--noryth-text-primary)] hover:bg-[var(--noryth-bg-hover)]"
                  >
                    <span>{s.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="relative z-0 min-h-0 flex-1 overflow-hidden p-1.5">
        {tabs.map((tab) => (
          <TerminalInstance
            key={tab.clientId}
            tab={tab}
            active={tab.clientId === activeId}
            clearSignal={clearSignals[tab.clientId] ?? 0}
          />
        ))}
      </div>
    </div>
  );
}
