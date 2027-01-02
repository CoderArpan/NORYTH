import { useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Sun, Moon } from "lucide-react";
import {
  CloseVectorIcon,
  MaximizeVectorIcon,
  MinimizeVectorIcon,
  SearchVectorIcon,
  SidebarToggleVectorIcon,
  TerminalVectorIcon,
} from "./NorythIcons";
import { isDarkTheme } from "../features/settings/themes";
import { isTauriRuntime } from "../services/ipc";
import { useWorkbenchStore } from "../stores/workbenchStore";

interface MenuAction {
  label: string;
  shortcut?: string;
  onClick: () => void;
}

export function TitleBar() {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onMouseDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);
  const {
    workspace,
    settings,
    openWorkspaceFlow,
    saveActiveTab,
    toggleSidebar,
    setSidebarView,
    openSettingsPage,
    toggleBottomPanel,
    toggleTheme,
    setCommandPaletteOpen,
    setQuickOpenOpen,
  } = useWorkbenchStore();

  const menus: Record<string, MenuAction[]> = {
    File: [
      { label: "Open Folder...", shortcut: "Ctrl+O", onClick: () => void openWorkspaceFlow() },
      { label: "Quick Open File...", shortcut: "Ctrl+P", onClick: () => setQuickOpenOpen(true) },
      { label: "Save", shortcut: "Ctrl+S", onClick: () => void saveActiveTab() },
    ],
    Edit: [
      { label: "Filter Workspace Files", onClick: () => setSidebarView("search") },
      { label: "Editor Settings", shortcut: "Ctrl+,", onClick: openSettingsPage },
    ],
    View: [
      {
        label: "Command Palette...",
        shortcut: "Ctrl+Shift+P",
        onClick: () => setCommandPaletteOpen(true),
      },
      { label: "Toggle Explorer", shortcut: "Ctrl+B", onClick: toggleSidebar },
      { label: "Toggle Terminal", shortcut: "Ctrl+J", onClick: () => toggleBottomPanel("terminal") },
      {
        label: isDarkTheme(settings.theme) ? "Switch to Light Theme" : "Switch to Dark Theme",
        onClick: () => void toggleTheme(),
      },
    ],
    Help: [
      {
        label: "NORYTH — Code is yours.",
        onClick: () => setCommandPaletteOpen(true),
      },
    ],
  };

  const handleMinimize = () => {
    if (isTauriRuntime()) void getCurrentWindow().minimize();
  };
  const handleMaximize = () => {
    if (isTauriRuntime()) void getCurrentWindow().toggleMaximize();
  };
  const handleClose = () => {
    if (isTauriRuntime()) void getCurrentWindow().close();
  };

  return (
    <header
      className="noryth-glass relative z-30 flex h-9 shrink-0 select-none items-center justify-between border-b border-[var(--noryth-border-subtle)] px-2.5 text-xs"
      data-tauri-drag-region
    >
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2 px-1 font-semibold tracking-wider text-[var(--noryth-text-primary)]">
          <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-[#090a0d] p-0.5">
            <img
              src="/noryth-logo.png"
              alt="NORYTH"
              className="h-full w-full object-contain"
            />
          </span>
          <span>NORYTH</span>
        </div>

        <nav ref={navRef} className="flex items-center gap-0.5">
          {Object.entries(menus).map(([name, items]) => (
            <div key={name} className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === name ? null : name)}
                onMouseEnter={() => {
                  if (openMenu && openMenu !== name) setOpenMenu(name);
                }}
                className={`rounded px-2 py-1 transition-colors ${
                  openMenu === name
                    ? "bg-[var(--noryth-bg-active)] text-[var(--noryth-text-primary)]"
                    : "text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                }`}
              >
                {name}
              </button>
              {openMenu === name && (
                <div className="noryth-modal-in absolute left-0 top-full z-50 pt-1">
                  <div className="noryth-glass-elevated min-w-56 rounded-lg border border-[var(--noryth-border-strong)] p-1">
                    {items.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          setOpenMenu(null);
                          item.onClick();
                        }}
                        className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs text-[var(--noryth-text-primary)] hover:bg-[var(--noryth-bg-hover)]"
                      >
                        <span>{item.label}</span>
                        {item.shortcut && (
                          <span className="ml-4 font-mono text-[10px] text-[var(--noryth-text-muted)]">
                            {item.shortcut}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </nav>
      </div>

      <button
        type="button"
        onClick={() => setQuickOpenOpen(true)}
        className="flex min-w-64 items-center justify-between gap-4 rounded-md border border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] px-3 py-1 text-[11px] text-[var(--noryth-text-secondary)] transition-colors hover:border-[var(--noryth-border-strong)] hover:text-[var(--noryth-text-primary)]"
        title="Quick Open File (Ctrl+P)"
      >
        <span className="flex items-center gap-2">
          <SearchVectorIcon className="h-3 w-3 text-[var(--noryth-accent)]" />
          <span>{workspace ? workspace.name : "Search files..."}</span>
        </span>
        <span className="font-mono text-[10px] text-[var(--noryth-text-muted)]">Ctrl+P</span>
      </button>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={toggleSidebar}
          title="Toggle Sidebar (Ctrl+B)"
          className="rounded p-1.5 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
        >
          <SidebarToggleVectorIcon className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => toggleBottomPanel("terminal")}
          title="Toggle Terminal (Ctrl+J)"
          className="rounded p-1.5 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
        >
          <TerminalVectorIcon className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => void toggleTheme()}
          title="Toggle Theme"
          className="rounded p-1.5 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
        >
          {isDarkTheme(settings.theme) ? (
            <Sun className="h-3.5 w-3.5" />
          ) : (
            <Moon className="h-3.5 w-3.5" />
          )}
        </button>

        <div className="mx-1 h-4 w-px bg-[var(--noryth-border-subtle)]" />

        <button
          type="button"
          aria-label="Minimize"
          onClick={handleMinimize}
          className="rounded p-1.5 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)]"
        >
          <MinimizeVectorIcon className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          aria-label="Maximize"
          onClick={handleMaximize}
          className="rounded p-1.5 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)]"
        >
          <MaximizeVectorIcon className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          aria-label="Close"
          onClick={handleClose}
          className="rounded p-1.5 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-danger)] hover:text-white"
        >
          <CloseVectorIcon className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
