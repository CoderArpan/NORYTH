import { useCallback, useEffect, useState } from "react";
import { ExternalLink, GitBranch, History, Loader2, RefreshCw } from "lucide-react";
import { FileTypeIcon } from "../../components/NorythIcons";
import { formatIpcError, isTauriRuntime, norythApi } from "../../services/ipc";
import { useWorkbenchStore } from "../../stores/workbenchStore";

interface GitChangedFile {
  code: string;
  path: string;
}

function parseGitStatus(raw: string): { branch: string; files: GitChangedFile[] } {
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  let branch = "HEAD";
  const files: GitChangedFile[] = [];

  for (const line of lines) {
    if (line.startsWith("## ")) {
      const header = line.slice(3).trim();
      branch = header.split("...")[0] || "HEAD";
      continue;
    }
    if (line.length >= 4) {
      const code = line.slice(0, 2).trim() || "M";
      let path = line.slice(3).trim();
      if (path.includes(" -> ")) {
        path = path.split(" -> ").pop() ?? path;
      }
      files.push({ code, path });
    }
  }
  return { branch, files };
}

function statusBadgeColor(code: string): string {
  if (code.includes("?")) return "text-[var(--noryth-success)]";
  if (code.includes("D")) return "text-[var(--noryth-danger)]";
  if (code.includes("A")) return "text-[var(--noryth-success)]";
  return "text-[var(--noryth-warning)]";
}

export function GitPanel() {
  const { workspace, openFile } = useWorkbenchStore();
  const [branch, setBranch] = useState("HEAD");
  const [files, setFiles] = useState<GitChangedFile[]>([]);
  const [commits, setCommits] = useState<string[]>([]);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [diffText, setDiffText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!workspace || !isTauriRuntime()) return;
    setLoading(true);
    setError(null);
    try {
      const [statusRes, logRes] = await Promise.all([
        norythApi.agentExecuteTool({ tool: "gitStatus" }),
        norythApi.agentExecuteTool({ tool: "gitLog", limit: 8 }),
      ]);
      if (statusRes.status === "completed" && typeof statusRes.output === "string") {
        const parsed = parseGitStatus(statusRes.output);
        setBranch(parsed.branch);
        setFiles(parsed.files);
      }
      if (logRes.status === "completed" && typeof logRes.output === "string") {
        setCommits(logRes.output.split(/\r?\n/).filter((l) => l.trim().length > 0));
      }
    } catch (err) {
      setError(formatIpcError(err));
    } finally {
      setLoading(false);
    }
  }, [workspace]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const inspectDiff = async (path: string) => {
    setSelectedPath(path);
    setDiffText(null);
    try {
      const res = await norythApi.agentExecuteTool({ tool: "gitDiff", relativePath: path });
      if (res.status === "completed" && typeof res.output === "string") {
        setDiffText(res.output || "(No unstaged diff — file may be untracked or staged)");
      }
    } catch (err) {
      setDiffText(formatIpcError(err));
    }
  };

  return (
    <div className="noryth-fade-slide flex h-full flex-col select-none">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--noryth-border-subtle)] px-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--noryth-text-secondary)]">
          Source Control
        </span>
        {workspace && (
          <button
            type="button"
            title="Refresh Git Status"
            onClick={() => void refresh()}
            className="rounded p-1 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--noryth-accent)]" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>

      {!workspace ? (
        <div className="p-4 text-xs text-[var(--noryth-text-muted)]">
          Open a git-tracked workspace folder to inspect changes.
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div className="flex items-center justify-between border-b border-[var(--noryth-border-subtle)] px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-[var(--noryth-text-primary)]">
              <GitBranch className="h-3.5 w-3.5 text-[var(--noryth-accent)]" />
              {branch}
            </span>
            <span className="text-[10px] text-[var(--noryth-text-muted)]">
              {files.length} change{files.length === 1 ? "" : "s"}
            </span>
          </div>

          {error && <div className="p-3 text-[11px] text-[var(--noryth-danger)]">{error}</div>}

          <div className="py-1">
            {files.length === 0 && !loading && !error ? (
              <p className="px-3 py-3 text-xs text-[var(--noryth-text-muted)]">
                Working tree clean.
              </p>
            ) : (
              files.map((f) => {
                const fileName = f.path.split("/").pop() ?? f.path;
                const active = selectedPath === f.path;
                return (
                  <div
                    key={f.path}
                    onClick={() => void inspectDiff(f.path)}
                    className={`group flex cursor-pointer items-center justify-between px-3 py-1.5 text-xs transition-colors ${
                      active
                        ? "bg-[var(--noryth-accent-muted)] text-[var(--noryth-text-primary)]"
                        : "text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <FileTypeIcon name={fileName} className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{f.path}</span>
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        title="Open File"
                        onClick={(e) => {
                          e.stopPropagation();
                          void openFile(f.path);
                        }}
                        className="hidden rounded p-0.5 text-[var(--noryth-text-muted)] hover:text-[var(--noryth-text-primary)] group-hover:block"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </button>
                      <span className={`font-mono text-[10px] font-semibold ${statusBadgeColor(f.code)}`}>
                        {f.code}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {selectedPath && diffText !== null && (
            <div className="border-t border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] p-2">
              <div className="mb-1 flex items-center justify-between text-[10px] text-[var(--noryth-text-muted)]">
                <span className="truncate font-mono">{selectedPath}</span>
                <button
                  type="button"
                  onClick={() => void openFile(selectedPath)}
                  className="shrink-0 text-[var(--noryth-accent)] hover:underline"
                >
                  Open
                </button>
              </div>
              <pre className="max-h-52 overflow-auto rounded border border-[var(--noryth-border-subtle)] p-2 font-mono text-[10px] leading-relaxed">
                {diffText.split("\n").slice(0, 120).map((line, idx) => {
                  const cls = line.startsWith("+") && !line.startsWith("+++")
                    ? "text-[var(--noryth-success)]"
                    : line.startsWith("-") && !line.startsWith("---")
                      ? "text-[var(--noryth-danger)]"
                      : line.startsWith("@@")
                        ? "text-[var(--noryth-accent)]"
                        : "text-[var(--noryth-text-secondary)]";
                  return (
                    <div key={idx} className={cls}>
                      {line}
                    </div>
                  );
                })}
              </pre>
            </div>
          )}

          {commits.length > 0 && (
            <div className="mt-auto border-t border-[var(--noryth-border-subtle)] p-2.5">
              <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--noryth-text-muted)]">
                <History className="h-3 w-3" />
                Recent Commits
              </div>
              <div className="space-y-1 font-mono text-[10px] text-[var(--noryth-text-secondary)]">
                {commits.map((c, idx) => (
                  <div key={idx} className="truncate" title={c}>
                    {c}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
