import { useWorkbenchStore } from "../../stores/workbenchStore";
import { AiAssistantPanel } from "../ai/AiAssistantPanel";
import { FileExplorer } from "../explorer/FileExplorer";
import { WorkspaceSearchPanel } from "../search/WorkspaceSearchPanel";
import { SettingsPanel } from "../settings/SettingsPanel";

export function SidebarHost() {
  const sidebarView = useWorkbenchStore((s) => s.sidebarView);

  switch (sidebarView) {
    case "search":
      return <WorkspaceSearchPanel />;
    case "ai":
      return <AiAssistantPanel />;
    case "settings":
      return <SettingsPanel />;
    case "explorer":
    default:
      return <FileExplorer />;
  }
}
