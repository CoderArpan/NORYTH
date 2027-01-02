import { useWorkbenchStore } from "../../stores/workbenchStore";
import { AiAssistantPanel } from "../ai/AiAssistantPanel";
import { FileExplorer } from "../explorer/FileExplorer";
import { GitPanel } from "../git/GitPanel";
import { WorkspaceSearchPanel } from "../search/WorkspaceSearchPanel";
import { SettingsPanel } from "../settings/SettingsPanel";

export function SidebarHost() {
  const sidebarView = useWorkbenchStore((s) => s.sidebarView);

  return (
    <div className="h-full w-full">
      <div className={sidebarView === "ai" ? "h-full" : "hidden"}>
        <AiAssistantPanel />
      </div>
      {sidebarView === "search" && <WorkspaceSearchPanel />}
      {sidebarView === "git" && <GitPanel />}
      {sidebarView === "settings" && <SettingsPanel />}
      {(sidebarView === "explorer" ||
        (sidebarView !== "ai" &&
          sidebarView !== "search" &&
          sidebarView !== "git" &&
          sidebarView !== "settings")) && <FileExplorer />}
    </div>
  );
}
