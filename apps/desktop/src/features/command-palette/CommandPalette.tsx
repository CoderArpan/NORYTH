import { useEffect, useMemo, useState } from "react";
import type { CommandItem } from "@noryth/shared-types";
import { Kbd } from "@noryth/design-system";
import { useWorkbenchStore } from "../../stores/workbenchStore";

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    openWorkspaceFlow,
    saveActiveTab,
    toggleSidebar,
    toggleBottomPanel,
    toggleTheme,
    settings,
    updateSettings,
  } = useWorkbenchStore();

  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);

  const commands: CommandItem[] = useMemo(
    () => [
      {
        id: "workspace.open",
        category: "File",
        label: "Open Workspace Folder...",
        shortcut: "Ctrl+O",
        action: () => void openWorkspaceFlow(),
      },
      {
        id: "file.save",
        category: "File",
        label: "Save Active File",
        shortcut: "Ctrl+S",
        action: () => void saveActiveTab(),
      },
      {
        id: "view.sidebar",
        category: "View",
        label: "Toggle File Explorer Sidebar",
        shortcut: "Ctrl+B",
        action: toggleSidebar,
      },
      {
        id: "view.terminal",
        category: "View",
        label: "Toggle Integrated Terminal",
        shortcut: "Ctrl+J",
        action: () => toggleBottomPanel("terminal"),
      },
      {
        id: "settings.open",
        category: "Settings",
        label: "Open Settings Page",
        shortcut: "Ctrl+,",
        action: () => useWorkbenchStore.getState().openSettingsPage(),
      },
      {
        id: "theme.toggle",
        category: "Appearance",
        label: `Switch Theme (Current: ${settings.theme})`,
        action: () => void toggleTheme(),
      },
      {
        id: "editor.wordWrap",
        category: "Editor",
        label: `Toggle Word Wrap (${settings.wordWrap ? "On" : "Off"})`,
        action: () => void updateSettings({ ...settings, wordWrap: !settings.wordWrap }),
      },
      {
        id: "editor.fontIncrease",
        category: "Editor",
        label: "Increase Editor Font Size",
        action: () => void updateSettings({ ...settings, fontSize: settings.fontSize + 1 }),
      },
      {
        id: "editor.fontDecrease",
        category: "Editor",
        label: "Decrease Editor Font Size",
        action: () => void updateSettings({ ...settings, fontSize: settings.fontSize - 1 }),
      },
    ],
    [
      openWorkspaceFlow,
      saveActiveTab,
      toggleSidebar,
      toggleBottomPanel,
      toggleTheme,
      settings,
      updateSettings,
    ],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) || cmd.category.toLowerCase().includes(q),
    );
  }, [commands, query]);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery("");
      setSelectedIdx(0);
    }
  }, [commandPaletteOpen]);

  if (!commandPaletteOpen) return null;

  const execute = (item: CommandItem | undefined) => {
    if (!item) return;
    setCommandPaletteOpen(false);
    item.action();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 pt-14 backdrop-blur-xs"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="noryth-glass-elevated noryth-modal-in w-full max-w-lg overflow-hidden rounded-xl border border-[var(--noryth-border-strong)]"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelectedIdx(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setCommandPaletteOpen(false);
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
              execute(filtered[selectedIdx]);
            }
          }}
          placeholder="Type a command..."
          className="w-full border-b border-[var(--noryth-border-subtle)] bg-transparent px-4 py-3 text-sm text-[var(--noryth-text-primary)] outline-none placeholder:text-[var(--noryth-text-muted)]"
        />

        <div className="max-h-72 overflow-y-auto p-1">
          {filtered.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-[var(--noryth-text-muted)]">
              No matching commands.
            </div>
          ) : (
            filtered.map((cmd, idx) => (
              <button
                key={cmd.id}
                type="button"
                onClick={() => execute(cmd)}
                className={`flex w-full items-center justify-between rounded px-3 py-2 text-left text-xs ${
                  idx === selectedIdx
                    ? "bg-[var(--noryth-accent-muted)] text-[var(--noryth-text-primary)]"
                    : "text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)]"
                }`}
              >
                <span>
                  <span className="mr-2 text-[var(--noryth-text-muted)]">{cmd.category}:</span>
                  {cmd.label}
                </span>
                {cmd.shortcut && <Kbd>{cmd.shortcut}</Kbd>}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
