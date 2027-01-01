import { ChevronRight, FolderOpen, Save, Search, Terminal, X } from "lucide-react";
import { CodeMirrorEditor } from "@noryth/editor-ui";
import { Button, Kbd } from "@noryth/design-system";
import { useWorkbenchStore } from "../../stores/workbenchStore";

export function EditorWorkspace() {
  const {
    workspace,
    recentWorkspaces,
    tabs,
    activeTabPath,
    jumpTarget,
    settings,
    setActiveTab,
    updateTabContent,
    updateTabCursor,
    saveTab,
    closeTab,
    openWorkspaceFlow,
    openWorkspacePath,
    setCommandPaletteOpen,
    setQuickOpenOpen,
    toggleBottomPanel,
  } = useWorkbenchStore();

  const activeTab = tabs.find((t) => t.path === activeTabPath) ?? null;

  const handleCloseTab = (path: string, isDirty: boolean) => {
    if (isDirty && !window.confirm(`Discard unsaved changes in "${path}"?`)) {
      return;
    }
    closeTab(path);
  };

  if (!activeTab) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center select-none">
        <div className="noryth-glass-elevated noryth-fade-slide w-full max-w-md rounded-2xl border border-[var(--noryth-border-strong)] p-8">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-[var(--noryth-border-strong)] bg-[#090a0d] p-2.5 shadow-md">
            <img
              src="/noryth-logo.png"
              alt="NORYTH"
              className="h-full w-full object-contain"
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
                      {rw.rootPath}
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
        <div className="flex h-full min-w-0 flex-1 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = tab.path === activeTab.path;
            return (
              <div
                key={tab.path}
                onClick={() => setActiveTab(tab.path)}
                className={`group relative flex h-full shrink-0 cursor-pointer items-center gap-2 border-r border-[var(--noryth-border-subtle)] px-3.5 text-xs transition-all duration-150 ${
                  isActive
                    ? "border-t-2 border-t-[var(--noryth-accent)] bg-[var(--noryth-bg-canvas)] font-medium text-[var(--noryth-text-primary)] shadow-[inset_0_1px_0_var(--noryth-glass-specular)]"
                    : "bg-transparent text-[var(--noryth-text-muted)] opacity-80 hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)] hover:opacity-100"
                }`}
              >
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

        <div className="flex items-center px-2">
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

      <div className="min-h-0 flex-1 overflow-hidden">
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
    </div>
  );
}
