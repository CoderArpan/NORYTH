import { useEffect, useMemo, useState } from "react";
import { CaseSensitive, ChevronDown, ChevronRight, Loader2, Search, X } from "lucide-react";
import type { SearchMatch, SearchResult } from "@noryth/shared-types";
import { FileTypeIcon } from "../../components/NorythIcons";
import { formatIpcError, isTauriRuntime, norythApi } from "../../services/ipc";
import { useWorkbenchStore } from "../../stores/workbenchStore";

function HighlightedLine({
  text,
  query,
  caseSensitive,
}: {
  text: string;
  query: string;
  caseSensitive: boolean;
}) {
  const q = query.trim();
  if (!q) return <span className="truncate">{text}</span>;
  const hay = caseSensitive ? text : text.toLowerCase();
  const needle = caseSensitive ? q : q.toLowerCase();
  const idx = hay.indexOf(needle);
  if (idx === -1) return <span className="truncate">{text}</span>;
  return (
    <span className="truncate">
      {text.slice(0, idx)}
      <mark className="rounded-sm bg-[var(--noryth-accent-muted)] px-0.5 text-[var(--noryth-text-primary)]">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </span>
  );
}

export function WorkspaceSearchPanel() {
  const { workspace, openFileAt } = useWorkbenchStore();
  const [query, setQuery] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [collapsedFiles, setCollapsedFiles] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const trimmed = query.trim();
    if (!workspace || !trimmed || !isTauriRuntime()) {
      setResult(null);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      norythApi
        .searchText(trimmed, caseSensitive, 200)
        .then((res) => {
          if (!cancelled) {
            setResult(res);
            setCollapsedFiles({});
            setLoading(false);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setError(formatIpcError(err));
            setLoading(false);
          }
        });
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [workspace, query, caseSensitive]);

  const grouped = useMemo(() => {
    const map = new Map<string, SearchMatch[]>();
    if (!result) return map;
    for (const m of result.matches) {
      const list = map.get(m.path);
      if (list) list.push(m);
      else map.set(m.path, [m]);
    }
    return map;
  }, [result]);

  return (
    <div className="noryth-fade-slide flex h-full flex-col select-none">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--noryth-border-subtle)] px-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--noryth-text-secondary)]">
          Search
        </span>
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--noryth-accent)]" />}
      </div>

      {!workspace ? (
        <div className="p-4 text-xs text-[var(--noryth-text-muted)]">
          Open a workspace folder to search across files.
        </div>
      ) : (
        <>
          <div className="space-y-2 border-b border-[var(--noryth-border-subtle)] p-2">
            <div className="flex items-center gap-1 rounded-md border border-[var(--noryth-border-strong)] bg-[var(--noryth-bg-canvas)] px-2 py-1 focus-within:border-[var(--noryth-accent)]">
              <Search className="h-3.5 w-3.5 shrink-0 text-[var(--noryth-text-muted)]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search in workspace (Ctrl+Shift+F)..."
                className="w-full bg-transparent text-xs text-[var(--noryth-text-primary)] outline-none placeholder:text-[var(--noryth-text-muted)]"
              />
              {query && (
                <button
                  type="button"
                  title="Clear search"
                  onClick={() => setQuery("")}
                  className="rounded p-0.5 text-[var(--noryth-text-muted)] hover:text-[var(--noryth-text-primary)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                title="Match Case"
                aria-pressed={caseSensitive}
                onClick={() => setCaseSensitive((v) => !v)}
                className={`rounded p-0.5 transition-colors ${
                  caseSensitive
                    ? "bg-[var(--noryth-accent-muted)] text-[var(--noryth-text-primary)]"
                    : "text-[var(--noryth-text-muted)] hover:text-[var(--noryth-text-primary)]"
                }`}
              >
                <CaseSensitive className="h-3.5 w-3.5" />
              </button>
            </div>

            {result && (
              <div className="text-[10px] text-[var(--noryth-text-muted)]">
                {result.matches.length} result{result.matches.length === 1 ? "" : "s"} in{" "}
                {grouped.size} file{grouped.size === 1 ? "" : "s"} ({result.filesSearched} scanned)
                {result.truncated ? " — truncated" : ""}
              </div>
            )}
            {error && <div className="text-[11px] text-[var(--noryth-danger)]">{error}</div>}
          </div>

          <div className="flex-1 overflow-y-auto py-1">
            {!query.trim() ? (
              <p className="px-3 py-4 text-xs text-[var(--noryth-text-muted)]">
                Type to search text across all UTF-8 files in the workspace.
              </p>
            ) : result && result.matches.length === 0 ? (
              <p className="px-3 py-4 text-xs text-[var(--noryth-text-muted)]">
                No matches found.
              </p>
            ) : (
              Array.from(grouped.entries()).map(([path, items]) => {
                const collapsed = Boolean(collapsedFiles[path]);
                const fileName = path.split("/").pop() ?? path;
                return (
                  <div key={path} className="mb-1">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedFiles((prev) => ({ ...prev, [path]: !prev[path] }))
                      }
                      className="flex w-full items-center justify-between px-2 py-1 text-left text-[11px] font-medium text-[var(--noryth-text-primary)] hover:bg-[var(--noryth-bg-hover)]"
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        {collapsed ? (
                          <ChevronRight className="h-3 w-3 shrink-0 text-[var(--noryth-text-muted)]" />
                        ) : (
                          <ChevronDown className="h-3 w-3 shrink-0 text-[var(--noryth-text-muted)]" />
                        )}
                        <FileTypeIcon name={fileName} className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{path}</span>
                      </span>
                      <span className="ml-2 rounded bg-[var(--noryth-bg-hover)] px-1.5 text-[10px] text-[var(--noryth-text-secondary)]">
                        {items.length}
                      </span>
                    </button>
                    {!collapsed &&
                      items.map((m, idx) => (
                        <button
                          key={`${m.path}:${m.line}:${m.column}:${idx}`}
                          type="button"
                          onClick={() => void openFileAt(m.path, m.line, m.column)}
                          className="flex w-full items-baseline gap-2 px-5 py-1 text-left font-mono text-[11px] text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                        >
                          <span className="shrink-0 text-[10px] text-[var(--noryth-text-muted)]">
                            {m.line}:
                          </span>
                          <HighlightedLine
                            text={m.lineText}
                            query={query}
                            caseSensitive={caseSensitive}
                          />
                        </button>
                      ))}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
}
