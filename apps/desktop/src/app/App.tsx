import { useEffect, useMemo } from "react";
import { TitleBar } from "../components/TitleBar";
import { StatusBar } from "../components/StatusBar";
import { WorkbenchLayout } from "../layouts/WorkbenchLayout";
import { ActivityRail } from "../features/activity-rail/ActivityRail";
import { SidebarHost } from "../features/sidebar/SidebarHost";
import { EditorWorkspace } from "../features/editor/EditorWorkspace";
import { BottomPanel } from "../features/terminal/BottomPanel";
import { CommandPalette } from "../features/command-palette/CommandPalette";
import { QuickOpen } from "../features/quick-open/QuickOpen";
import { useKeybindings } from "../hooks/useKeybindings";
import { useWorkbenchStore } from "../stores/workbenchStore";

export function App() {
  const loadSettings = useWorkbenchStore((s) => s.loadSettings);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  // Read live state via getState() so keybindings never re-register on keystrokes.
  const bindings = useMemo(
    () => [
      {
        key: "p",
        ctrlOrMeta: true,
        shift: false,
        handler: () => {
          const s = useWorkbenchStore.getState();
          s.setQuickOpenOpen(!s.quickOpenOpen);
        },
      },
      {
        key: "p",
        ctrlOrMeta: true,
        shift: true,
        handler: () => {
          const s = useWorkbenchStore.getState();
          s.setCommandPaletteOpen(!s.commandPaletteOpen);
        },
      },
      {
        key: "F1",
        handler: () => {
          const s = useWorkbenchStore.getState();
          s.setCommandPaletteOpen(!s.commandPaletteOpen);
        },
      },
      {
        key: "b",
        ctrlOrMeta: true,
        handler: () => useWorkbenchStore.getState().toggleSidebar(),
      },
      {
        key: "a",
        ctrlOrMeta: true,
        shift: true,
        handler: () => useWorkbenchStore.getState().setSidebarView("ai"),
      },
      {
        key: "f",
        ctrlOrMeta: true,
        shift: true,
        handler: () => useWorkbenchStore.getState().setSidebarView("search"),
      },
      {
        key: "j",
        ctrlOrMeta: true,
        handler: () => useWorkbenchStore.getState().toggleBottomPanel("terminal"),
      },
      {
        key: "o",
        ctrlOrMeta: true,
        handler: () => void useWorkbenchStore.getState().openWorkspaceFlow(),
      },
      {
        key: "s",
        ctrlOrMeta: true,
        handler: () => void useWorkbenchStore.getState().saveActiveTab(),
      },
      {
        key: "w",
        ctrlOrMeta: true,
        handler: () => {
          const s = useWorkbenchStore.getState();
          if (!s.activeTabPath) return;
          const active = s.tabs.find((t) => t.path === s.activeTabPath);
          if (active?.isDirty && !window.confirm(`Discard unsaved changes in "${active.name}"?`)) {
            return;
          }
          s.closeTab(s.activeTabPath);
        },
      },
    ],
    [],
  );

  useKeybindings(bindings);

  return (
    <>
      <WorkbenchLayout
        titleBar={<TitleBar />}
        activityRail={<ActivityRail />}
        sidebar={<SidebarHost />}
        editor={<EditorWorkspace />}
        bottomPanel={<BottomPanel />}
        statusBar={<StatusBar />}
      />
      <QuickOpen />
      <CommandPalette />
    </>
  );
}
