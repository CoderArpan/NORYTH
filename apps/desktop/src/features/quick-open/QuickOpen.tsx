import { useEffect, useMemo, useState } from "react";
import { FileText, Search } from "lucide-react";
import type { FileNode } from "@noryth/shared-types";
import { Kbd } from "@noryth/design-system";
import { useWorkbenchStore } from "../../stores/workbenchStore";

function flattenFiles(nodes: FileNode[]): FileNode[] {
  const result: FileNode[] = [];
  for (const node of nodes) {
    if (node.isDir) {
      if (node.children) {
        result.push(...flattenFiles(node.children));
      }
    } else {
      result.push(node);
    }
  }
  return result;
}

export function QuickOpen() {
  const {
    quickOpenOpen,
    setQuickOpenOpen,
    setCommandPaletteOpen,
    tree,
    workspace,
    openFile,
  } = useWorkbenchStore();

  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);

  const allFiles = useMemo(() => flattenFiles(tree), [tree]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allFiles.slice(0, 40);
    return allFiles
      .filter((f) => f.path.toLowerCase().includes(q) || f.name.toLowerCase().includes(q))
      .slice(0, 40);
  }, [allFiles, query]);

  useEffect(() => {
    if (quickOpenOpen) {
      setQuery("");
      setSelectedIdx(0);
    }
  }, [quickOpenOpen]);

  if (!quickOpenOpen) return null;

  const openSelected = (file: FileNode | undefined) => {
    if (!file) return;
    setQuickOpenOpen(false);
    void openFile(file.path);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 pt-14 backdrop-blur-xs"
      onClick={() => setQuickOpenOpen(false)}
    >
      <div
        className="noryth-glass-elevated noryth-modal-in w-full max-w-xl overflow-hidden rounded-xl border border-[var(--noryth-border-strong)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-[var(--noryth-border-subtle)] px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--noryth-accent)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              const val = e.target.value;
              if (val.startsWith(">")) {
                setQuickOpenOpen(false);
                setCommandPaletteOpen(true);
                return;
              }
              setQuery(val);
              setSelectedIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuickOpenOpen(false);
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIdx((i) => Math.min(filtered.length - 1, i + 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIdx((i) => Math.max(0, i - 1));
              }
              if (e.key === "Enter") {
                e.preventDefault();
                openSelected(filtered[selectedIdx]);
              }
            }}
            placeholder={
              workspace
                ? "Go to file by name (type > for commands)..."
                : "Open a workspace folder first (type > for commands)..."
            }
            className="w-full bg-transparent text-sm text-[var(--noryth-text-primary)] outline-none placeholder:text-[var(--noryth-text-muted)]"
          />
          <Kbd>Esc</Kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {!workspace ? (
            <div className="px-3 py-6 text-center text-xs text-[var(--noryth-text-muted)]">
              No workspace open. Use <Kbd>Ctrl+O</Kbd> to open a folder.
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-[var(--noryth-text-muted)]">
              No matching files found.
            </div>
          ) : (
            filtered.map((file, idx) => (
              <button
                key={file.path}
                type="button"
                onClick={() => openSelected(file)}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs transition-colors ${
                  idx === selectedIdx
                    ? "bg-[var(--noryth-accent-muted)] text-[var(--noryth-text-primary)]"
                    : "text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)]"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--noryth-accent)]" />
                  <span className="font-medium text-[var(--noryth-text-primary)]">{file.name}</span>
                  <span className="truncate text-[11px] text-[var(--noryth-text-muted)]">
                    {file.path}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
