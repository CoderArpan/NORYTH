import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, FolderOpen, Save, Search, Terminal, X } from "lucide-react";
import { CodeMirrorEditor } from "@noryth/editor-ui";
import { Button, Kbd } from "@noryth/design-system";
import { FileTypeIcon } from "../../components/NorythIcons";
import { norythApi } from "../../services/ipc";
import { useWorkbenchStore } from "../../stores/workbenchStore";
import { SettingsPage } from "../settings/SettingsPage";

function formatDisplayPath(path: string): string {
  return path.replace(/^\\\\\?\\([A-Za-z]:\\)/, "$1");
}

export function EditorWorkspace() {
  const {
    workspace,
    recentWorkspaces,
    tabs,
    activeTabPath,
    settingsOpen,
    jumpTarget,
    settings,
    updateSettings,
    setActiveTab,
    updateTabContent,
    updateTabCursor,
    saveTab,
    closeTab,
    openWorkspaceFlow,
    openWorkspacePath,
    setCommandPaletteOpen,
    setQuickOpenOpen,
    setSidebarView,
    openSettingsPage,
    toggleBottomPanel,
  } = useWorkbenchStore();

  const [tabMenu, setTabMenu] = useState<{ path: string; x: number; y: number } | null>(null);
  const [editorMenu, setEditorMenu] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!tabMenu && !editorMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setTabMenu(null);
        setEditorMenu(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tabMenu, editorMenu]);

  const activeTab = tabs.find((t) => t.path === activeTabPath) ?? null;

  useEffect(() => {
    if (!settings.autoSave || !activeTab?.isDirty) return;
    const targetPath = activeTab.path;
    const timer = window.setTimeout(() => {
      void saveTab(targetPath);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [settings.autoSave, activeTab?.path, activeTab?.isDirty, activeTab?.content, saveTab]);

  const handleCloseTab = (path: string, isDirty: boolean) => {
    if (isDirty && !window.confirm(`Discard unsaved changes in "${path}"?`)) {
      return;
    }
    closeTab(path);
  };

  const handleCloseOthers = (keepPath: string) => {
    const others = tabs.filter((t) => t.path !== keepPath);
    const dirtyCount = others.filter((t) => t.isDirty).length;
    if (
      dirtyCount > 0 &&
      !window.confirm(`Discard unsaved changes in ${dirtyCount} other tab(s)?`)
    ) {
      return;
    }
    for (const t of others) closeTab(t.path);
  };

  const handleCloseAll = () => {
    const dirtyCount = tabs.filter((t) => t.isDirty).length;
    if (
      dirtyCount > 0 &&
      !window.confirm(`Discard unsaved changes in ${dirtyCount} open tab(s)?`)
    ) {
      return;
    }
    for (const t of tabs) closeTab(t.path);
  };

  if (settingsOpen) {
    return <SettingsPage />;
  }

  if (!activeTab) {
    if (workspace) {
      return (
        <div className="flex h-full flex-col items-center justify-center overflow-y-auto p-6 text-center select-none">
          <div className="noryth-fade-slide w-full max-w-sm space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center p-1.5 opacity-90">
            <img
              src="/noryth-logo.png"
              alt="NORYTH"
              className="h-full w-full object-contain drop-shadow-[0_0_8px_rgba(255,255,255,0.16)]"
            />
          </div>
            <div>
              <p className="text-xs font-semibold tracking-wide text-[var(--noryth-text-secondary)]">
                {workspace.name}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--noryth-text-muted)]">
                Select a file from the Explorer or press Ctrl+P to jump to any file.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button variant="primary" size="sm" onClick={() => setQuickOpenOpen(true)}>
                <Search className="h-3.5 w-3.5" />
                Quick Open
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setSidebarView("search")}>
                Filter Files
              </Button>
              <Button variant="ghost" size="sm" onClick={openSettingsPage}>
                Settings
              </Button>
            </div>
            <div className="mx-auto max-w-xs space-y-1.5 border-t border-[var(--noryth-border-subtle)] pt-4 text-xs text-[var(--noryth-text-muted)]">
              <div className="flex items-center justify-between">
                <span>Quick Open File</span>
                <Kbd>Ctrl+P</Kbd>
              </div>
              <div className="flex items-center justify-between">
                <span>Command Palette</span>
                <Kbd>Ctrl+Shift+P</Kbd>
              </div>
              <div className="flex items-center justify-between">
                <span>Settings</span>
                <Kbd>Ctrl+,</Kbd>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="flex h-full flex-col items-center overflow-y-auto p-6 text-center select-none">
        <div className="noryth-glass-elevated noryth-fade-slide my-auto w-full max-w-md rounded-2xl border border-[var(--noryth-border-strong)] p-7">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center p-1.5">
          <img
            src="/noryth-logo.png"
            alt="NORYTH"
            className="h-full w-full object-contain drop-shadow-[0_0_10px_rgba(255,255,255,0.18)]"
          />
        </div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--noryth-text-primary)]">
            NORYTH
          </h1>
          <p className="mt-1 text-xs font-medium tracking-wide text-[var(--noryth-accent)]">
            Code is yours.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <Button variant="primary" onClick={() => void openWorkspaceFlow()}>
              <FolderOpen className="h-3.5 w-3.5" />
              Open Folder
            </Button>
            <Button variant="ghost" onClick={() => setQuickOpenOpen(true)}>
              <Search className="h-3.5 w-3.5" />
              Quick Open
            </Button>
            <Button variant="ghost" onClick={() => toggleBottomPanel("terminal")}>
              <Terminal className="h-3.5 w-3.5" />
              Terminal
            </Button>
          </div>

          <div className="mt-7 space-y-2 border-t border-[var(--noryth-border-subtle)] pt-5 text-left text-xs text-[var(--noryth-text-secondary)]">
            <button
              type="button"
              onClick={() => setQuickOpenOpen(true)}
              className="flex w-full items-center justify-between rounded px-2 py-1 hover:bg-[var(--noryth-bg-hover)]"
            >
              <span>Quick Open File</span>
              <Kbd>Ctrl+P</Kbd>
            </button>
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="flex w-full items-center justify-between rounded px-2 py-1 hover:bg-[var(--noryth-bg-hover)]"
            >
              <span>Command Palette</span>
              <Kbd>Ctrl+Shift+P</Kbd>
            </button>
            <div className="flex items-center justify-between px-2 py-1">
              <span>Toggle Explorer</span>
              <Kbd>Ctrl+B</Kbd>
            </div>
            <div className="flex items-center justify-between px-2 py-1">
              <span>Toggle Terminal</span>
              <Kbd>Ctrl+J</Kbd>
            </div>
          </div>

          {recentWorkspaces.length > 0 && (
            <div className="mt-5 border-t border-[var(--noryth-border-subtle)] pt-4 text-left">
              <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--noryth-text-muted)]">
                Recent Workspaces
              </div>
              <div className="space-y-1">
                {recentWorkspaces.map((rw) => (
                  <button
                    key={rw.rootPath}
                    type="button"
                    onClick={() => void openWorkspacePath(rw.rootPath)}
                    className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--noryth-text-secondary)] transition-colors hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                  >
                    <span className="font-medium text-[var(--noryth-text-primary)]">{rw.name}</span>
                    <span className="ml-3 max-w-52 truncate font-mono text-[10px] text-[var(--noryth-text-muted)]">
                      {formatDisplayPath(rw.rootPath)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const pathSegments = activeTab.path.split("/");

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--noryth-bg-canvas)]">
      <div className="noryth-glass flex h-9 shrink-0 items-center justify-between border-b border-[var(--noryth-border-subtle)]">
        <div
          className="flex h-full min-w-0 flex-1 overflow-x-auto"
          onWheel={(e) => {
            if (e.deltaY !== 0) {
              e.currentTarget.scrollLeft += e.deltaY;
            }
          }}
        >
          {tabs.map((tab) => {
            const isActive = tab.path === activeTab.path;
            return (
              <div
                key={tab.path}
                onClick={() => setActiveTab(tab.path)}
                onMouseDown={(e) => {
                  if (e.button === 1) {
                    e.preventDefault();
                    handleCloseTab(tab.path, tab.isDirty);
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setTabMenu({ path: tab.path, x: e.clientX, y: e.clientY });
                }}
                className={`group relative flex h-full shrink-0 cursor-pointer items-center gap-2 border-r border-[var(--noryth-border-subtle)] px-3.5 text-xs transition-all duration-150 ${
                  isActive
                    ? "border-t-2 border-t-[var(--noryth-accent)] bg-[var(--noryth-bg-canvas)] font-medium text-[var(--noryth-text-primary)] shadow-[inset_0_1px_0_var(--noryth-glass-specular)]"
                    : "bg-transparent text-[var(--noryth-text-muted)] opacity-80 hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)] hover:opacity-100"
                }`}
              >
                <FileTypeIcon name={tab.name} className="h-4 w-4 shrink-0" />
                <span className="max-w-44 truncate">{tab.name}</span>
                {tab.isDirty && (
                  <span
                    title="Unsaved changes"
                    className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--noryth-warning)] ring-2 ring-[rgba(251,191,36,0.28)]"
                  />
                )}
                <button
                  type="button"
                  aria-label={`Close ${tab.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCloseTab(tab.path, tab.isDirty);
                  }}
                  className="rounded p-0.5 text-[var(--noryth-text-muted)] opacity-65 hover:bg-[var(--noryth-bg-active)] hover:text-[var(--noryth-text-primary)] hover:opacity-100"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-1 px-2">
          {tabs.length > 1 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={handleCloseAll}
              title="Close All Tabs"
            >
              Close All
            </Button>
          )}
          <Button
            size="sm"
            variant={activeTab.isDirty ? "primary" : "ghost"}
            disabled={!activeTab.isDirty}
            onClick={() => void saveTab(activeTab.path)}
            title="Save (Ctrl+S)"
          >
            <Save className="h-3.5 w-3.5" />
            {activeTab.isDirty ? "Save *" : "Save"}
          </Button>
        </div>
      </div>

      {tabMenu &&
        createPortal(
          <div
            className="fixed inset-0 z-50"
            onMouseDown={() => setTabMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setTabMenu(null);
            }}
          >
            <div
              style={{ left: tabMenu.x, top: tabMenu.y }}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="noryth-glass-elevated noryth-modal-in fixed w-40 rounded-lg border border-[var(--noryth-border-strong)] p-1 text-xs shadow-xl"
            >
            <button
              type="button"
              onClick={() => {
                const target = tabs.find((t) => t.path === tabMenu.path);
                setTabMenu(null);
                if (target) handleCloseTab(target.path, target.isDirty);
              }}
              className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                const keep = tabMenu.path;
                setTabMenu(null);
                handleCloseOthers(keep);
              }}
              className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              Close Others
            </button>
            <button
              type="button"
              onClick={() => {
                setTabMenu(null);
                handleCloseAll();
              }}
              className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-danger)] hover:bg-[var(--noryth-bg-hover)]"
            >
              Close All
            </button>
            <div className="my-1 border-t border-[var(--noryth-border-subtle)]" />
            <button
              type="button"
              onClick={() => {
                const p = tabMenu.path;
                setTabMenu(null);
                void norythApi.revealInExplorer(p);
              }}
              className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              Reveal in File Explorer
            </button>
            <button
              type="button"
              onClick={() => {
                const p = tabMenu.path;
                setTabMenu(null);
                if (workspace) {
                  const cleanRoot = formatDisplayPath(workspace.rootPath);
                  const sep = cleanRoot.includes("\\") ? "\\" : "/";
                  void navigator.clipboard?.writeText(
                    `${cleanRoot.replace(/[\\/]+$/, "")}${sep}${p.replace(/\//g, sep)}`,
                  );
                }
              }}
              className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              Copy Full Path
            </button>
            <button
              type="button"
              onClick={() => {
                const p = tabMenu.path;
                setTabMenu(null);
                void navigator.clipboard?.writeText(p);
              }}
              className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              Copy Relative Path
            </button>
            </div>
          </div>,
          document.body,
        )}

      <div className="noryth-glass flex h-6 shrink-0 items-center gap-1 border-b border-[var(--noryth-border-subtle)] px-3 text-[11px] text-[var(--noryth-text-muted)] select-none">
        {workspace && <span className="text-[var(--noryth-text-secondary)]">{workspace.name}</span>}
        {pathSegments.map((seg, idx) => (
          <span key={`${seg}-${idx}`} className="flex items-center gap-1">
            <ChevronRight className="h-3 w-3 opacity-60" />
            <span
              className={
                idx === pathSegments.length - 1
                  ? "font-medium text-[var(--noryth-text-primary)]"
                  : ""
              }
            >
              {seg}
            </span>
          </span>
        ))}
      </div>

      <div
        className="min-h-0 flex-1 overflow-hidden"
        onContextMenu={(e) => {
          e.preventDefault();
          setEditorMenu({ x: e.clientX, y: e.clientY });
        }}
      >
        <CodeMirrorEditor
          documentId={activeTab.path}
          value={activeTab.content}
          language={activeTab.language}
          settings={settings}
          jumpTarget={jumpTarget?.path === activeTab.path ? jumpTarget : null}
          onChange={(next) => updateTabContent(activeTab.path, next)}
          onCursorChange={(pos) => updateTabCursor(activeTab.path, pos.line, pos.column)}
          onSave={() => void saveTab(activeTab.path)}
        />
      </div>

      {editorMenu &&
        createPortal(
          <div
            className="fixed inset-0 z-50"
            onMouseDown={() => setEditorMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setEditorMenu(null);
            }}
          >
            <div
              style={{ left: editorMenu.x, top: editorMenu.y }}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="noryth-glass-elevated noryth-modal-in fixed w-52 rounded-lg border border-[var(--noryth-border-strong)] p-1 text-xs shadow-xl"
            >
            <button
              type="button"
              onClick={() => {
                const selected = window.getSelection()?.toString() ?? "";
                setEditorMenu(null);
                if (selected) void navigator.clipboard?.writeText(selected);
              }}
              className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              <span>Copy Selection</span>
              <span className="font-mono text-[10px] text-[var(--noryth-text-muted)]">Ctrl+C</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditorMenu(null);
                void norythApi.revealInExplorer(activeTab.path);
              }}
              className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              Reveal in File Explorer
            </button>
            <button
              type="button"
              onClick={() => {
                setEditorMenu(null);
                if (workspace) {
                  const cleanRoot = formatDisplayPath(workspace.rootPath);
                  const sep = cleanRoot.includes("\\") ? "\\" : "/";
                  void navigator.clipboard?.writeText(
                    `${cleanRoot.replace(/[\\/]+$/, "")}${sep}${activeTab.path.replace(/\//g, sep)}`,
                  );
                }
              }}
              className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              Copy Full Path
            </button>
            <button
              type="button"
              onClick={() => {
                setEditorMenu(null);
                void navigator.clipboard?.writeText(activeTab.path);
              }}
              className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              Copy Relative Path
            </button>
            <div className="my-1 border-t border-[var(--noryth-border-subtle)]" />
            <button
              type="button"
              disabled={!activeTab.isDirty}
              onClick={() => {
                setEditorMenu(null);
                void saveTab(activeTab.path);
              }}
              className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)] disabled:opacity-40"
            >
              <span>Save File</span>
              <span className="font-mono text-[10px] text-[var(--noryth-text-muted)]">Ctrl+S</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditorMenu(null);
                void updateSettings({ ...settings, wordWrap: !settings.wordWrap });
              }}
              className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              <span>{settings.wordWrap ? "Disable Word Wrap" : "Enable Word Wrap"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditorMenu(null);
                setCommandPaletteOpen(true);
              }}
              className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              <span>Command Palette...</span>
              <span className="font-mono text-[10px] text-[var(--noryth-text-muted)]">Ctrl+Shift+P</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditorMenu(null);
                openSettingsPage();
              }}
              className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              <span>Settings</span>
              <span className="font-mono text-[10px] text-[var(--noryth-text-muted)]">Ctrl+,</span>
            </button>
            <div className="my-1 border-t border-[var(--noryth-border-subtle)]" />
            <button
              type="button"
              onClick={() => {
                setEditorMenu(null);
                handleCloseTab(activeTab.path, activeTab.isDirty);
              }}
              className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-[var(--noryth-danger)] hover:bg-[var(--noryth-bg-hover)]"
            >
              <span>Close Tab</span>
              <span className="font-mono text-[10px] text-[var(--noryth-text-muted)]">Ctrl+W</span>
            </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
