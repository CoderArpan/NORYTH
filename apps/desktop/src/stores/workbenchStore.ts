import { create } from "zustand";
import type {
  AiMessage,
  BottomPanelTab,
  EditorSettings,
  EditorTab,
  FileNode,
  LanguageId,
  SidebarView,
  WorkspaceInfo,
} from "@noryth/shared-types";
import { isDarkTheme } from "../features/settings/themes";
import { formatIpcError, isTauriRuntime, norythApi } from "../services/ipc";

const AI_HISTORY_STORAGE_PREFIX = "noryth.ai.chatHistory.";
const RECENT_WORKSPACES_KEY = "noryth.recentWorkspaces";

function loadRecentWorkspaces(): WorkspaceInfo[] {
  try {
    const raw = window.localStorage.getItem(RECENT_WORKSPACES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WorkspaceInfo[]).slice(0, 5) : [];
  } catch {
    return [];
  }
}

function saveRecentWorkspace(ws: WorkspaceInfo): WorkspaceInfo[] {
  const existing = loadRecentWorkspaces().filter((w) => w.rootPath !== ws.rootPath);
  const next = [ws, ...existing].slice(0, 5);
  try {
    window.localStorage.setItem(RECENT_WORKSPACES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

function workspaceHistoryKey(rootPath?: string | null): string {
  const scope = rootPath ? encodeURIComponent(rootPath) : "__global__";
  return `${AI_HISTORY_STORAGE_PREFIX}${scope}`;
}

function loadPersistedAiMessages(rootPath?: string | null): AiMessage[] {
  try {
    const raw = window.localStorage.getItem(workspaceHistoryKey(rootPath));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AiMessage[]).slice(-100) : [];
  } catch {
    return [];
  }
}

function persistAiMessages(messages: AiMessage[], rootPath?: string | null) {
  try {
    window.localStorage.setItem(
      workspaceHistoryKey(rootPath),
      JSON.stringify(messages.slice(-100)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

const DEFAULT_SETTINGS: EditorSettings = {
  theme: "dark",
  iconPack: "noryth",
  fontSize: 14,
  tabSize: 2,
  wordWrap: false,
  lineNumbers: true,
  insertSpaces: true,
  autoSave: false,
};

interface WorkbenchState {
  workspace: WorkspaceInfo | null;
  recentWorkspaces: WorkspaceInfo[];
  tree: FileNode[];
  loadingTree: boolean;

  tabs: EditorTab[];
  activeTabPath: string | null;
  jumpTarget: { path: string; line: number; column: number; nonce: number } | null;

  settings: EditorSettings;
  sidebarVisible: boolean;
  settingsOpen: boolean;
  sidebarView: SidebarView;
  bottomPanelVisible: boolean;
  bottomPanelTab: BottomPanelTab;
  commandPaletteOpen: boolean;
  quickOpenOpen: boolean;

  outputLogs: string[];
  errorBanner: string | null;

  aiMessages: AiMessage[];
  setAiMessages: (updater: AiMessage[] | ((prev: AiMessage[]) => AiMessage[])) => void;
  clearAiMessages: () => void;

  clearError: () => void;
  appendOutput: (line: string) => void;
  setSidebarVisible: (visible: boolean) => void;
  openSettingsPage: () => void;
  closeSettingsPage: () => void;
  setSidebarView: (view: SidebarView) => void;
  toggleSidebar: () => void;
  setBottomPanelVisible: (visible: boolean) => void;
  toggleBottomPanel: (tab?: BottomPanelTab) => void;
  setBottomPanelTab: (tab: BottomPanelTab) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setQuickOpenOpen: (open: boolean) => void;

  openWorkspaceFlow: () => Promise<void>;
  openWorkspacePath: (path: string) => Promise<void>;
  refreshTree: () => Promise<void>;

  openFile: (relativePath: string) => Promise<void>;
  openFileAt: (relativePath: string, line: number, column: number) => Promise<void>;
  reloadOpenTab: (relativePath: string) => Promise<void>;
  setActiveTab: (path: string) => void;
  updateTabContent: (path: string, content: string) => void;
  updateTabCursor: (path: string, line: number, column: number) => void;
  setTabLanguage: (path: string, language: LanguageId) => void;
  saveTab: (path: string) => Promise<void>;
  saveActiveTab: () => Promise<void>;
  closeTab: (path: string) => void;

  createFile: (relativePath: string) => Promise<void>;
  createDir: (relativePath: string) => Promise<void>;
  renameEntry: (fromRelative: string, toRelative: string) => Promise<void>;
  deleteEntry: (relativePath: string) => Promise<void>;

  loadSettings: () => Promise<void>;
  updateSettings: (next: EditorSettings) => Promise<void>;
  toggleTheme: () => Promise<void>;
}

export const useWorkbenchStore = create<WorkbenchState>((set, get) => ({
  workspace: null,
  recentWorkspaces: typeof window !== "undefined" ? loadRecentWorkspaces() : [],
  tree: [],
  loadingTree: false,

  tabs: [],
  activeTabPath: null,
  jumpTarget: null,

  settings: DEFAULT_SETTINGS,
  sidebarVisible: true,
  settingsOpen: false,
  sidebarView: "explorer",
  bottomPanelVisible: true,
  bottomPanelTab: "terminal",
  commandPaletteOpen: false,
  quickOpenOpen: false,

  outputLogs: ["NORYTH initialized. Ready."],
  errorBanner: null,

  aiMessages: typeof window !== "undefined" ? loadPersistedAiMessages(null) : [],
  setAiMessages: (updater) =>
    set((state) => {
      const next = typeof updater === "function" ? updater(state.aiMessages) : updater;
      persistAiMessages(next, state.workspace?.rootPath);
      return { aiMessages: next };
    }),
  clearAiMessages: () =>
    set((state) => {
      persistAiMessages([], state.workspace?.rootPath);
      return { aiMessages: [] };
    }),

  clearError: () => set({ errorBanner: null }),

  appendOutput: (line) =>
    set((state) => ({
      outputLogs: [...state.outputLogs.slice(-199), `[${new Date().toLocaleTimeString()}] ${line}`],
    })),

  setSidebarVisible: (visible) => set({ sidebarVisible: visible }),
  openSettingsPage: () => set({ settingsOpen: true }),
  closeSettingsPage: () => set({ settingsOpen: false }),
  setSidebarView: (view) =>
    set((s) => {
      if (s.sidebarVisible && s.sidebarView === view) {
        return { sidebarVisible: false };
      }
      return { sidebarVisible: true, sidebarView: view };
    }),
  toggleSidebar: () => set((s) => ({ sidebarVisible: !s.sidebarVisible })),
  setBottomPanelVisible: (visible) => set({ bottomPanelVisible: visible }),
  toggleBottomPanel: (tab) =>
    set((s) => {
      if (tab && (!s.bottomPanelVisible || s.bottomPanelTab !== tab)) {
        return { bottomPanelVisible: true, bottomPanelTab: tab };
      }
      return { bottomPanelVisible: !s.bottomPanelVisible };
    }),
  setBottomPanelTab: (tab) => set({ bottomPanelTab: tab, bottomPanelVisible: true }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open, quickOpenOpen: false }),
  setQuickOpenOpen: (open) => set({ quickOpenOpen: open, commandPaletteOpen: false }),

  openWorkspaceFlow: async () => {
    try {
      const selected = await norythApi.pickWorkspaceFolder();
      if (!selected) return;
      await get().openWorkspacePath(selected);
    } catch (err) {
      set({ errorBanner: formatIpcError(err) });
    }
  },

  openWorkspacePath: async (path: string) => {
    set({ loadingTree: true, errorBanner: null });
    try {
      const workspace = await norythApi.openWorkspace(path);
      const tree = await norythApi.listWorkspaceTree();
      const recentWorkspaces =
        typeof window !== "undefined" ? saveRecentWorkspace(workspace) : [];
      set({
        workspace,
        recentWorkspaces,
        tree,
        tabs: [],
        activeTabPath: null,
        aiMessages: typeof window !== "undefined" ? loadPersistedAiMessages(workspace.rootPath) : [],
        loadingTree: false,
      });
      get().appendOutput(`Opened workspace: ${workspace.rootPath}`);
    } catch (err) {
      set({ loadingTree: false, errorBanner: formatIpcError(err) });
    }
  },

  refreshTree: async () => {
    if (!get().workspace) return;
    set({ loadingTree: true });
    try {
      const tree = await norythApi.listWorkspaceTree();
      set({ tree, loadingTree: false });
    } catch (err) {
      set({ loadingTree: false, errorBanner: formatIpcError(err) });
    }
  },

  openFile: async (relativePath: string) => {
    const existing = get().tabs.find((t) => t.path === relativePath);
    if (existing) {
      set({ activeTabPath: relativePath, settingsOpen: false });
      return;
    }

    try {
      const doc = await norythApi.readFile(relativePath);
      const tab: EditorTab = {
        path: doc.path,
        name: doc.name,
        language: doc.language,
        content: doc.content,
        savedContent: doc.content,
        isDirty: false,
        cursorLine: 1,
        cursorColumn: 1,
      };
      set((state) => ({
        tabs: [...state.tabs, tab],
        activeTabPath: tab.path,
        settingsOpen: false,
        errorBanner: null,
      }));
    } catch (err) {
      set({ errorBanner: formatIpcError(err) });
    }
  },

  openFileAt: async (relativePath: string, line: number, column: number) => {
    await get().openFile(relativePath);
    set({
      jumpTarget: {
        path: relativePath,
        line,
        column,
        nonce: Date.now(),
      },
    });
  },

  reloadOpenTab: async (relativePath: string) => {
    const exists = get().tabs.some((t) => t.path === relativePath);
    if (!exists) return;
    try {
      const doc = await norythApi.readFile(relativePath);
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.path === relativePath
            ? { ...t, content: doc.content, savedContent: doc.content, isDirty: false }
            : t,
        ),
      }));
    } catch {
      // Ignore if file was deleted
    }
  },

  setActiveTab: (path) => set({ activeTabPath: path, settingsOpen: false }),

  updateTabContent: (path, content) =>
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.path === path
          ? { ...tab, content, isDirty: content !== tab.savedContent }
          : tab,
      ),
    })),

  updateTabCursor: (path, cursorLine, cursorColumn) =>
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.path === path ? { ...tab, cursorLine, cursorColumn } : tab,
      ),
    })),

  setTabLanguage: (path, language) =>
    set((state) => ({
      tabs: state.tabs.map((tab) => (tab.path === path ? { ...tab, language } : tab)),
    })),

  saveTab: async (path: string) => {
    const tab = get().tabs.find((t) => t.path === path);
    if (!tab) return;
    try {
      await norythApi.writeFile(tab.path, tab.content);
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.path === path ? { ...t, savedContent: t.content, isDirty: false } : t,
        ),
        errorBanner: null,
      }));
      get().appendOutput(`Saved ${tab.path}`);
    } catch (err) {
      set({ errorBanner: formatIpcError(err) });
    }
  },

  saveActiveTab: async () => {
    const active = get().activeTabPath;
    if (active) {
      await get().saveTab(active);
    }
  },

  closeTab: (path: string) =>
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.path === path);
      if (idx === -1) return state;
      const nextTabs = state.tabs.filter((t) => t.path !== path);
      let nextActive = state.activeTabPath;
      if (state.activeTabPath === path) {
        nextActive = nextTabs[Math.min(idx, nextTabs.length - 1)]?.path ?? null;
      }
      return { tabs: nextTabs, activeTabPath: nextActive };
    }),

  createFile: async (relativePath: string) => {
    try {
      await norythApi.createFile(relativePath);
      await get().refreshTree();
      await get().openFile(relativePath);
    } catch (err) {
      set({ errorBanner: formatIpcError(err) });
    }
  },

  createDir: async (relativePath: string) => {
    try {
      await norythApi.createDir(relativePath);
      await get().refreshTree();
    } catch (err) {
      set({ errorBanner: formatIpcError(err) });
    }
  },

  renameEntry: async (fromRelative: string, toRelative: string) => {
    try {
      const newPath = await norythApi.renameEntry(fromRelative, toRelative);
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.path === fromRelative
            ? { ...t, path: newPath, name: newPath.split("/").pop() ?? newPath }
            : t,
        ),
        activeTabPath: state.activeTabPath === fromRelative ? newPath : state.activeTabPath,
      }));
      await get().refreshTree();
    } catch (err) {
      set({ errorBanner: formatIpcError(err) });
    }
  },

  deleteEntry: async (relativePath: string) => {
    try {
      await norythApi.deleteEntry(relativePath);
      set((state) => {
        const nextTabs = state.tabs.filter(
          (t) => t.path !== relativePath && !t.path.startsWith(`${relativePath}/`),
        );
        const activeStillExists = nextTabs.some((t) => t.path === state.activeTabPath);
        return {
          tabs: nextTabs,
          activeTabPath: activeStillExists ? state.activeTabPath : (nextTabs[0]?.path ?? null),
        };
      });
      await get().refreshTree();
    } catch (err) {
      set({ errorBanner: formatIpcError(err) });
    }
  },

  loadSettings: async () => {
    if (!isTauriRuntime()) return;
    try {
      const settings = await norythApi.getSettings();
      document.documentElement.setAttribute("data-theme", settings.theme);
      set({ settings });
    } catch (err) {
      set({ errorBanner: formatIpcError(err) });
    }
  },

  updateSettings: async (next: EditorSettings) => {
    document.documentElement.setAttribute("data-theme", next.theme);
    set({ settings: next });
    if (!isTauriRuntime()) return;
    try {
      const saved = await norythApi.updateSettings(next);
      document.documentElement.setAttribute("data-theme", saved.theme);
      set({ settings: saved });
    } catch (err) {
      set({ errorBanner: formatIpcError(err) });
    }
  },

  toggleTheme: async () => {
    const current = get().settings;
    const nextTheme = isDarkTheme(current.theme) ? "light" : "dark";
    await get().updateSettings({ ...current, theme: nextTheme });
  },
}));
