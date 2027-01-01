import { memo, useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  File,
  FilePlus,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type { FileNode } from "@noryth/shared-types";
import { Button } from "@noryth/design-system";
import { useWorkbenchStore } from "../../stores/workbenchStore";

interface TreeNodeProps {
  node: FileNode;
  depth: number;
  activePath: string | null;
  onSelectFile: (path: string) => void;
  onRename: (from: string, to: string) => Promise<void>;
  onDelete: (path: string) => Promise<void>;
}

const TreeNodeItem = memo(function TreeNodeItem({
  node,
  depth,
  activePath,
  onSelectFile,
  onRename,
  onDelete,
}: TreeNodeProps) {
  const [expanded, setExpanded] = useState(depth === 0);
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(node.name);
  const isActive = activePath === node.path;

  useEffect(() => {
    setDraftName(node.name);
  }, [node.name]);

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
            expanded ? (
              <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[var(--noryth-accent)]" />
            ) : (
              <Folder className="h-3.5 w-3.5 shrink-0 text-[var(--noryth-accent)]" />
            )
          ) : (
            <File className="h-3.5 w-3.5 shrink-0 text-[var(--noryth-text-muted)]" />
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
              onSelectFile={onSelectFile}
              onRename={onRename}
              onDelete={onDelete}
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
  } = useWorkbenchStore();

  const [creatingKind, setCreatingKind] = useState<"file" | "dir" | null>(null);
  const [newEntryName, setNewEntryName] = useState("");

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
        {workspace && (
          <div className="flex items-center gap-0.5">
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
          </div>
        )}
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
        <div className="flex-1 overflow-y-auto py-1">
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
                onSelectFile={(path) => void openFile(path)}
                onRename={renameEntry}
                onDelete={deleteEntry}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}
