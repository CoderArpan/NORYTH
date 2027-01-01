import { useState } from "react";
import { FolderGit2, Terminal } from "lucide-react";
import type { LanguageId } from "@noryth/shared-types";
import { useWorkbenchStore } from "../stores/workbenchStore";

const LANGUAGES: { id: LanguageId; label: string }[] = [
  { id: "rust", label: "Rust" },
  { id: "typescript", label: "TypeScript" },
  { id: "tsx", label: "TypeScript React" },
  { id: "javascript", label: "JavaScript" },
  { id: "jsx", label: "JavaScript React" },
  { id: "python", label: "Python" },
  { id: "go", label: "Go" },
  { id: "cpp", label: "C / C++" },
  { id: "java", label: "Java" },
  { id: "php", label: "PHP" },
  { id: "sql", label: "SQL" },
  { id: "json", label: "JSON" },
  { id: "markdown", label: "Markdown" },
  { id: "html", label: "HTML" },
  { id: "css", label: "CSS" },
  { id: "xml", label: "XML" },
  { id: "toml", label: "TOML" },
  { id: "yaml", label: "YAML" },
  { id: "shell", label: "Shell" },
  { id: "dockerfile", label: "Dockerfile" },
  { id: "plaintext", label: "Plain Text" },
];

export function StatusBar() {
  const { workspace, tabs, activeTabPath, settings, toggleTheme, toggleBottomPanel, setTabLanguage } =
    useWorkbenchStore();
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const activeTab = tabs.find((t) => t.path === activeTabPath);

  const activeLangLabel =
    LANGUAGES.find((l) => l.id === activeTab?.language)?.label ?? activeTab?.language;

  return (
    <footer className="noryth-glass relative z-20 flex h-6 shrink-0 select-none items-center justify-between border-t border-[var(--noryth-border-subtle)] px-3 text-[11px] text-[var(--noryth-text-secondary)]">
      <div className="flex items-center gap-3">
        <span className="flex items-center gap-1.5 font-medium text-[var(--noryth-text-primary)]">
          <FolderGit2 className="h-3.5 w-3.5 text-[var(--noryth-accent)]" />
          {workspace ? workspace.name : "No Workspace"}
        </span>
        {activeTab && (
          <span className="truncate text-[var(--noryth-text-muted)]">{activeTab.path}</span>
        )}
      </div>

      <div className="flex items-center gap-4">
        {activeTab && (
          <>
            <span className="font-mono">
              Ln {activeTab.cursorLine}, Col {activeTab.cursorColumn}
            </span>
            <span>Spaces: {settings.tabSize}</span>
            <div className="relative">
              <button
                type="button"
                onClick={() => setLangMenuOpen((v) => !v)}
                className="rounded px-1.5 py-0.5 hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                title="Select Language Mode"
              >
                {activeLangLabel}
              </button>
              {langMenuOpen && (
                <div className="noryth-glass-elevated noryth-modal-in absolute bottom-full right-0 z-50 mb-1.5 max-h-64 w-44 overflow-y-auto rounded-lg border border-[var(--noryth-border-strong)] p-1">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => {
                        setTabLanguage(activeTab.path, lang.id);
                        setLangMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs ${
                        activeTab.language === lang.id
                          ? "bg-[var(--noryth-accent-muted)] font-medium text-[var(--noryth-text-primary)]"
                          : "text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)]"
                      }`}
                    >
                      <span>{lang.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
        <button
          type="button"
          onClick={() => toggleBottomPanel("terminal")}
          className="flex items-center gap-1 hover:text-[var(--noryth-text-primary)]"
        >
          <Terminal className="h-3 w-3" />
          <span>Terminal</span>
        </button>
        <button
          type="button"
          onClick={() => void toggleTheme()}
          className="capitalize hover:text-[var(--noryth-text-primary)]"
        >
          {settings.theme}
        </button>
      </div>
    </footer>
  );
}
