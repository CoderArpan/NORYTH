import { describe, it, expect, beforeEach } from "vitest";
import { useWorkbenchStore } from "./workbenchStore";

describe("workbenchStore", () => {
  beforeEach(() => {
    useWorkbenchStore.setState({
      tabs: [],
      activeTabPath: null,
      sidebarVisible: true,
      bottomPanelVisible: true,
      bottomPanelTab: "terminal",
      commandPaletteOpen: false,
    });
  });

  it("tracks dirty state when tab content changes", () => {
    useWorkbenchStore.setState({
      tabs: [
        {
          path: "src/main.rs",
          name: "main.rs",
          language: "rust",
          content: "fn main() {}",
          savedContent: "fn main() {}",
          isDirty: false,
          cursorLine: 1,
          cursorColumn: 1,
        },
      ],
      activeTabPath: "src/main.rs",
    });

    useWorkbenchStore.getState().updateTabContent("src/main.rs", "fn main() { println!(); }");
    expect(useWorkbenchStore.getState().tabs[0].isDirty).toBe(true);

    useWorkbenchStore.getState().updateTabContent("src/main.rs", "fn main() {}");
    expect(useWorkbenchStore.getState().tabs[0].isDirty).toBe(false);
  });

  it("switches active tab when closing current tab", () => {
    useWorkbenchStore.setState({
      tabs: [
        {
          path: "a.ts",
          name: "a.ts",
          language: "typescript",
          content: "",
          savedContent: "",
          isDirty: false,
          cursorLine: 1,
          cursorColumn: 1,
        },
        {
          path: "b.ts",
          name: "b.ts",
          language: "typescript",
          content: "",
          savedContent: "",
          isDirty: false,
          cursorLine: 1,
          cursorColumn: 1,
        },
      ],
      activeTabPath: "a.ts",
    });

    useWorkbenchStore.getState().closeTab("a.ts");
    expect(useWorkbenchStore.getState().activeTabPath).toBe("b.ts");
    expect(useWorkbenchStore.getState().tabs).toHaveLength(1);
  });

  it("isolates AI chat history per workspace", () => {
    useWorkbenchStore.setState({ workspace: { name: "repoA", rootPath: "/repoA" } });
    useWorkbenchStore.getState().setAiMessages([{ role: "user", content: "hi repoA" }]);
    expect(useWorkbenchStore.getState().aiMessages).toHaveLength(1);

    useWorkbenchStore.setState({
      workspace: { name: "repoB", rootPath: "/repoB" },
      aiMessages: [],
    });
    useWorkbenchStore.getState().setAiMessages([{ role: "user", content: "hi repoB" }]);
    expect(useWorkbenchStore.getState().aiMessages[0].content).toBe("hi repoB");

    const savedA = window.localStorage.getItem("noryth.ai.chatHistory.%2FrepoA");
    expect(savedA).toContain("hi repoA");
    expect(savedA).not.toContain("hi repoB");
  });
});
