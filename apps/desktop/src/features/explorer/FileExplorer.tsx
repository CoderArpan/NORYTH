import { memo, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  ChevronRight,
  FilePlus,
  FolderOpen,
  FolderPlus,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type { FileNode } from "@noryth/shared-types";
import { Button } from "@noryth/design-system";
import {
  CollapseAllVectorIcon,
  FileTypeIcon,
  FolderTypeIcon,
  SearchVectorIcon,
  SidebarToggleVectorIcon,
} from "../../components/NorythIcons";
import { norythApi } from "../../services/ipc";
import { useWorkbenchStore } from "../../stores/workbenchStore";

interface TreeNodeProps {
  node: FileNode;
  depth: number;
  activePath: string | null;
  collapseNonce: number;
  renameTarget: { path: string; nonce: number } | null;
  onSelectFile: (path: string) => void;
  onRename: (from: string, to: string) => Promise<void>;
  onDelete: (path: string) => Promise<void>;
  onContextMenu: (node: FileNode, x: number, y: number) => void;
}

const TreeNodeItem = memo(function TreeNodeItem({
  node,
  depth,
  activePath,
  collapseNonce,
  renameTarget,
  onSelectFile,
  onRename,
  onDelete,
  onContextMenu,
}: TreeNodeProps) {
  const [expanded, setExpanded] = useState(depth === 0);
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(node.name);
  const isActive = activePath === node.path;

  useEffect(() => {
    setDraftName(node.name);
  }, [node.name]);

  useEffect(() => {
    if (collapseNonce > 0) {
      setExpanded(false);
    }
  }, [collapseNonce]);

  useEffect(() => {
    if (renameTarget && renameTarget.path === node.path) {
      setDraftName(node.name);
      setRenaming(true);
    }
  }, [renameTarget, node.path, node.name]);

  const commitRename = async () => {
    setRenaming(false);
    const trimmed = draftName.trim();
    if (!trimmed || trimmed === node.name) {
      setDraftName(node.name);
      return;
    }
    const parent = node.path.includes("/") ? node.path.slice(0, node.path.lastIndexOf("/")) : "";
    const target = parent ? `${parent}/${trimmed}` : trimmed;
    await onRename(node.path, target);
  };

  return (
    <div>
      <div
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        className={`group mx-1 flex h-7 cursor-pointer items-center justify-between rounded-md pr-2 text-xs transition-all duration-150 ease-[var(--noryth-ease-liquid)] ${
          isActive
            ? "bg-[var(--noryth-accent-muted)] text-[var(--noryth-text-primary)] shadow-[inset_0_1px_0_var(--noryth-glass-specular)]"
            : "text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
        }`}
        onClick={() => {
          if (node.isDir) {
            setExpanded((e) => !e);
          } else {
            onSelectFile(node.path);
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onContextMenu(node, e.clientX, e.clientY);
        }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {node.isDir ? (
            expanded ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--noryth-text-muted)]" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--noryth-text-muted)]" />
            )
          ) : (
            <span className="w-3.5 shrink-0" />
          )}

          {node.isDir ? (
            <FolderTypeIcon name={node.name} open={expanded} className="h-4 w-4 shrink-0" />
          ) : (
            <FileTypeIcon name={node.name} className="h-4 w-4 shrink-0" />
          )}

          {renaming ? (
            <input
              autoFocus
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onBlur={() => void commitRename()}
              onKeyDown={(e) => {
                if (e.key === "Enter") void commitRename();
                if (e.key === "Escape") {
                  setDraftName(node.name);
                  setRenaming(false);
                }
              }}
              className="w-full rounded border border-[var(--noryth-accent)] bg-[var(--noryth-bg-canvas)] px-1 text-xs text-[var(--noryth-text-primary)] outline-none"
            />
          ) : (
            <span className="truncate">{node.name}</span>
          )}
        </div>

        {!renaming && (
          <div className="hidden items-center gap-0.5 group-hover:flex">
            <button
              type="button"
              title="Rename"
              onClick={(e) => {
                e.stopPropagation();
                setDraftName(node.name);
                setRenaming(true);
              }}
              className="rounded p-0.5 hover:bg-[var(--noryth-bg-active)]"
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              type="button"
              title="Delete"
              onClick={(e) => {
                e.stopPropagation();
                if (window.confirm(`Delete "${node.path}"?`)) {
                  void onDelete(node.path);
                }
              }}
              className="rounded p-0.5 hover:bg-[rgba(244,63,94,0.2)] hover:text-[var(--noryth-danger)]"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {node.isDir && expanded && node.children && (
        <div className="noryth-fade-slide">
          {node.children.map((child) => (
            <TreeNodeItem
              key={child.path}
              node={child}
              depth={depth + 1}
              activePath={activePath}
              collapseNonce={collapseNonce}
              renameTarget={renameTarget}
              onSelectFile={onSelectFile}
              onRename={onRename}
              onDelete={onDelete}
              onContextMenu={onContextMenu}
            />
          ))}
        </div>
      )}
    </div>
  );
});

export function FileExplorer() {
  const {
    workspace,
    tree,
    loadingTree,
    activeTabPath,
    openWorkspaceFlow,
    refreshTree,
    openFile,
    createFile,
    createDir,
    renameEntry,
    deleteEntry,
    setQuickOpenOpen,
    toggleSidebar,
  } = useWorkbenchStore();

  const [creatingKind, setCreatingKind] = useState<"file" | "dir" | null>(null);
  const [newEntryName, setNewEntryName] = useState("");
  const [collapseNonce, setCollapseNonce] = useState(0);
  const [renameTarget, setRenameTarget] = useState<{ path: string; nonce: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    node: FileNode | null;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [contextMenu]);

  const submitCreate = async () => {
    const trimmed = newEntryName.trim();
    const kind = creatingKind;
    setCreatingKind(null);
    setNewEntryName("");
    if (!trimmed || !kind) return;
    if (kind === "file") {
      await createFile(trimmed);
    } else {
      await createDir(trimmed);
    }
  };

  return (
    <div className="flex h-full flex-col select-none">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--noryth-border-subtle)] px-3">
        <span className="text-[11px] font-semibold tracking-wider text-[var(--noryth-text-secondary)] uppercase">
          Explorer
        </span>
        <div className="flex items-center gap-0.5">
          {workspace ? (
            <>
              <button
                type="button"
                title="New File"
                onClick={() => {
                  setCreatingKind("file");
                  setNewEntryName("");
                }}
                className="rounded p-1 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
              >
                <FilePlus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="New Folder"
                onClick={() => {
                  setCreatingKind("dir");
                  setNewEntryName("");
                }}
                className="rounded p-1 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Refresh"
                onClick={() => void refreshTree()}
                className="rounded p-1 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingTree ? "animate-spin" : ""}`} />
              </button>
              <button
                type="button"
                title="Collapse Folders in Explorer"
                onClick={() => setCollapseNonce((n) => n + 1)}
                className="rounded p-1 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
              >
                <CollapseAllVectorIcon className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              title="Open Folder (Ctrl+O)"
              onClick={() => void openWorkspaceFlow()}
              className="rounded p-1 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              <FolderOpen className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            title="Quick Open File (Ctrl+P)"
            onClick={() => setQuickOpenOpen(true)}
            className="rounded p-1 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
          >
            <SearchVectorIcon className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Hide Explorer (Ctrl+B)"
            onClick={toggleSidebar}
            className="rounded p-1 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
          >
            <SidebarToggleVectorIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {!workspace ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center">
          <p className="text-xs text-[var(--noryth-text-secondary)]">
            Open a local folder to browse files and start editing.
          </p>
          <Button variant="primary" size="md" onClick={() => void openWorkspaceFlow()}>
            Open Folder
          </Button>
        </div>
      ) : (
        <div
          className="flex-1 overflow-y-auto py-1"
          onContextMenu={(e) => {
            e.preventDefault();
            setContextMenu({ node: null, x: e.clientX, y: e.clientY });
          }}
        >
          {creatingKind && (
            <div className="px-2 py-1">
              <input
                autoFocus
                placeholder={creatingKind === "file" ? "path/to/file.ts" : "path/to/folder"}
                value={newEntryName}
                onChange={(e) => setNewEntryName(e.target.value)}
                onBlur={() => void submitCreate()}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void submitCreate();
                  if (e.key === "Escape") {
                    setCreatingKind(null);
                    setNewEntryName("");
                  }
                }}
                className="w-full rounded border border-[var(--noryth-accent)] bg-[var(--noryth-bg-canvas)] px-2 py-1 text-xs text-[var(--noryth-text-primary)] outline-none"
              />
            </div>
          )}

          {tree.length === 0 ? (
            <p className="px-3 py-4 text-xs text-[var(--noryth-text-muted)]">
              Workspace is empty.
            </p>
          ) : (
            tree.map((node) => (
              <TreeNodeItem
                key={node.path}
                node={node}
                depth={0}
                activePath={activeTabPath}
                collapseNonce={collapseNonce}
                renameTarget={renameTarget}
                onSelectFile={(path) => void openFile(path)}
                onRename={renameEntry}
                onDelete={deleteEntry}
                onContextMenu={(targetNode, x, y) =>
                  setContextMenu({ node: targetNode, x, y })
                }
              />
            ))
          )}
        </div>
      )}

      {contextMenu &&
        createPortal(
          <div
            className="fixed inset-0 z-50"
            onMouseDown={() => setContextMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu(null);
            }}
          >
            <div
              style={{ left: contextMenu.x, top: contextMenu.y }}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="noryth-glass-elevated noryth-modal-in fixed w-48 rounded-lg border border-[var(--noryth-border-strong)] p-1 text-xs shadow-xl"
            >
            {contextMenu.node && !contextMenu.node.isDir && (
              <button
                type="button"
                onClick={() => {
                  const p = contextMenu.node?.path;
                  setContextMenu(null);
                  if (p) void openFile(p);
                }}
                className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
              >
                Open
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const target = contextMenu.node;
                const prefix = target
                  ? target.isDir
                    ? `${target.path}/`
                    : target.path.includes("/")
                      ? `${target.path.slice(0, target.path.lastIndexOf("/"))}/`
                      : ""
                  : "";
                setContextMenu(null);
                setCreatingKind("file");
                setNewEntryName(prefix);
              }}
              className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              New File...
            </button>
            <button
              type="button"
              onClick={() => {
                const target = contextMenu.node;
                const prefix = target
                  ? target.isDir
                    ? `${target.path}/`
                    : target.path.includes("/")
                      ? `${target.path.slice(0, target.path.lastIndexOf("/"))}/`
                      : ""
                  : "";
                setContextMenu(null);
                setCreatingKind("dir");
                setNewEntryName(prefix);
              }}
              className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            >
              New Folder...
            </button>
            {contextMenu.node ? (
              <>
                <div className="my-1 border-t border-[var(--noryth-border-subtle)]" />
                <button
                  type="button"
                  onClick={() => {
                    const p = contextMenu.node?.path;
                    setContextMenu(null);
                    if (p) void norythApi.revealInExplorer(p);
                  }}
                  className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                >
                  Reveal in File Explorer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const p = contextMenu.node?.path;
                    setContextMenu(null);
                    if (p && workspace) {
                      const cleanRoot = workspace.rootPath.replace(/^\\\\\?\\([A-Za-z]:\\)/, "$1");
                      const sep = cleanRoot.includes("\\") ? "\\" : "/";
                      const full = `${cleanRoot.replace(/[\\/]+$/, "")}${sep}${p.replace(/\//g, sep)}`;
                      void navigator.clipboard?.writeText(full);
                    }
                  }}
                  className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                >
                  Copy Full Path
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const p = contextMenu.node?.path;
                    setContextMenu(null);
                    if (p) void navigator.clipboard?.writeText(p);
                  }}
                  className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                >
                  Copy Relative Path
                </button>
                <div className="my-1 border-t border-[var(--noryth-border-subtle)]" />
                <button
                  type="button"
                  onClick={() => {
                    const p = contextMenu.node?.path;
                    setContextMenu(null);
                    if (p) setRenameTarget({ path: p, nonce: Date.now() });
                  }}
                  className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                >
                  Rename
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const p = contextMenu.node?.path;
                    setContextMenu(null);
                    if (p && window.confirm(`Delete "${p}"?`)) {
                      void deleteEntry(p);
                    }
                  }}
                  className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-danger)] hover:bg-[var(--noryth-bg-hover)]"
                >
                  Delete
                </button>
              </>
            ) : (
              <>
                <div className="my-1 border-t border-[var(--noryth-border-subtle)]" />
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    void refreshTree();
                  }}
                  className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                >
                  Refresh Explorer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    setCollapseNonce((n) => n + 1);
                  }}
                  className="flex w-full rounded px-2.5 py-1.5 text-left text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                >
                  Collapse All Folders
                </button>
              </>
            )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
