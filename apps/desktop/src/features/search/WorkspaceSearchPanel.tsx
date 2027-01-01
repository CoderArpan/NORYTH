import { useMemo, useState } from "react";
import { FileText, Search } from "lucide-react";
import type { FileNode } from "@noryth/shared-types";
import { useWorkbenchStore } from "../../stores/workbenchStore";

function flattenFiles(nodes: FileNode[]): FileNode[] {
  const result: FileNode[] = [];
  for (const node of nodes) {
    if (node.isDir && node.children) {
      result.push(...flattenFiles(node.children));
    } else if (!node.isDir) {
      result.push(node);
    }
  }
  return result;
}

export function WorkspaceSearchPanel() {
  const { workspace, tree, openFile, activeTabPath } = useWorkbenchStore();
  const [query, setQuery] = useState("");

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const files = flattenFiles(tree);
    if (!q) return files.slice(0, 50);
    return files
      .filter((f) => f.path.toLowerCase().includes(q) || f.name.toLowerCase().includes(q))
      .slice(0, 50);
  }, [tree, query]);

  return (
    <div className="noryth-fade-slide flex h-full flex-col select-none">
      <div className="flex h-9 shrink-0 items-center border-b border-[var(--noryth-border-subtle)] px-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--noryth-text-secondary)]">
          File Filter
        </span>
      </div>

      {!workspace ? (
        <div className="p-4 text-xs text-[var(--noryth-text-muted)]">
          Open a workspace folder to filter files.
        </div>
      ) : (
        <>
          <div className="border-b border-[var(--noryth-border-subtle)] p-2">
            <div className="flex items-center gap-1.5 rounded-md border border-[var(--noryth-border-strong)] bg-[var(--noryth-bg-canvas)] px-2 py-1">
              <Search className="h-3.5 w-3.5 shrink-0 text-[var(--noryth-text-muted)]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by file name or path..."
                className="w-full bg-transparent text-xs text-[var(--noryth-text-primary)] outline-none placeholder:text-[var(--noryth-text-muted)]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-1">
            {matches.length === 0 ? (
              <p className="px-3 py-4 text-xs text-[var(--noryth-text-muted)]">No matching files.</p>
            ) : (
              matches.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => void openFile(file.path)}
                  className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
                    activeTabPath === file.path
                      ? "bg-[var(--noryth-accent-muted)] text-[var(--noryth-text-primary)]"
                      : "text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--noryth-accent)]" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{file.name}</div>
                    <div className="truncate text-[10px] text-[var(--noryth-text-muted)]">
                      {file.path}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
