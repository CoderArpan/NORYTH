import { useEffect, useRef, useState } from "react";
import { FolderGit2, Terminal } from "lucide-react";
import type { LanguageId } from "@noryth/shared-types";
import {
  NORYTH_THEMES,
  THEME_CATEGORIES,
  matchesThemeCategory,
  type ThemeCategory,
} from "../features/settings/themes";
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
  { id: "csharp", label: "C#" },
  { id: "kotlin", label: "Kotlin" },
  { id: "scala", label: "Scala" },
  { id: "dart", label: "Dart" },
  { id: "objectivec", label: "Objective-C" },
  { id: "swift", label: "Swift" },
  { id: "ruby", label: "Ruby" },
  { id: "lua", label: "Lua" },
  { id: "perl", label: "Perl" },
  { id: "r", label: "R" },
  { id: "haskell", label: "Haskell" },
  { id: "clojure", label: "Clojure" },
  { id: "erlang", label: "Erlang" },
  { id: "julia", label: "Julia" },
  { id: "groovy", label: "Groovy" },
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
  { id: "powershell", label: "PowerShell" },
  { id: "dockerfile", label: "Dockerfile" },
  { id: "cmake", label: "CMake" },
  { id: "protobuf", label: "Protobuf" },
  { id: "properties", label: "INI / Properties" },
  { id: "diff", label: "Diff / Patch" },
  { id: "nginx", label: "Nginx" },
  { id: "latex", label: "LaTeX" },
  { id: "plaintext", label: "Plain Text" },
];

export function StatusBar() {
  const {
    workspace,
    tabs,
    activeTabPath,
    settings,
    updateSettings,
    openSettingsPage,
    toggleBottomPanel,
    setTabLanguage,
  } = useWorkbenchStore();
  const [openMenu, setOpenMenu] = useState<"lang" | "indent" | "theme" | null>(null);
  const [themeCategory, setThemeCategory] = useState<"All" | ThemeCategory>("All");
  const footerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onMouseDown = (e: MouseEvent) => {
      if (footerRef.current && !footerRef.current.contains(e.target as Node)) {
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
  const activeTab = tabs.find((t) => t.path === activeTabPath);

  const activeLangLabel =
    LANGUAGES.find((l) => l.id === activeTab?.language)?.label ?? activeTab?.language;
  const activeThemeLabel =
    NORYTH_THEMES.find((t) => t.id === settings.theme)?.name ?? settings.theme;

  return (
    <footer
      ref={footerRef}
      className="noryth-glass relative z-20 flex h-6 shrink-0 select-none items-center justify-between border-t border-[var(--noryth-border-subtle)] px-3 text-[11px] text-[var(--noryth-text-secondary)]"
    >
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
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === "indent" ? null : "indent"))}
                className="rounded px-1.5 py-0.5 hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                title="Configure Indentation"
              >
                {settings.insertSpaces ? "Spaces" : "Tabs"}: {settings.tabSize}
              </button>
              {openMenu === "indent" && (
                <div className="noryth-glass-elevated noryth-modal-in absolute bottom-full right-0 z-50 mb-1.5 w-40 rounded-lg border border-[var(--noryth-border-strong)] p-1">
                  {[2, 4, 8].map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => {
                        void updateSettings({ ...settings, tabSize: size });
                        setOpenMenu(null);
                      }}
                      className={`flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs ${
                        settings.tabSize === size
                          ? "bg-[var(--noryth-accent-muted)] font-medium text-[var(--noryth-text-primary)]"
                          : "text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)]"
                      }`}
                    >
                      <span>Indent Size: {size}</span>
                    </button>
                  ))}
                  <div className="my-1 border-t border-[var(--noryth-border-subtle)]" />
                  <button
                    type="button"
                    onClick={() => {
                      void updateSettings({ ...settings, insertSpaces: !settings.insertSpaces });
                      setOpenMenu(null);
                    }}
                    className="flex w-full rounded px-2 py-1 text-left text-xs text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                  >
                    {settings.insertSpaces ? "Switch to Tabs" : "Switch to Spaces"}
                  </button>
                </div>
              )}
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === "lang" ? null : "lang"))}
                className="rounded px-1.5 py-0.5 hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                title="Select Language Mode"
              >
                {activeLangLabel}
              </button>
              {openMenu === "lang" && (
                <div className="noryth-glass-elevated noryth-modal-in absolute bottom-full right-0 z-50 mb-1.5 max-h-64 w-44 overflow-y-auto rounded-lg border border-[var(--noryth-border-strong)] p-1">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => {
                        setTabLanguage(activeTab.path, lang.id);
                        setOpenMenu(null);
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
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === "theme" ? null : "theme"))}
            className="rounded px-1.5 py-0.5 hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
            title="Switch Color Theme"
          >
            {activeThemeLabel}
          </button>
          {openMenu === "theme" && (
            <div className="noryth-glass-elevated noryth-modal-in absolute bottom-full right-0 z-50 mb-1.5 w-64 rounded-lg border border-[var(--noryth-border-strong)] p-1.5">
              <div className="mb-1.5 flex flex-wrap gap-1 border-b border-[var(--noryth-border-subtle)] pb-1.5">
                {THEME_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setThemeCategory(cat)}
                    className={`rounded px-1.5 py-0.5 text-[10px] transition-colors ${
                      themeCategory === cat
                        ? "bg-[var(--noryth-accent-muted)] font-medium text-[var(--noryth-text-primary)]"
                        : "text-[var(--noryth-text-muted)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="max-h-60 overflow-y-auto">
                {NORYTH_THEMES.filter((t) => matchesThemeCategory(t, themeCategory)).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      void updateSettings({ ...settings, theme: t.id });
                      setOpenMenu(null);
                    }}
                    className={`flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs ${
                      settings.theme === t.id
                        ? "bg-[var(--noryth-accent-muted)] font-medium text-[var(--noryth-text-primary)]"
                        : "text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)]"
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/20"
                      style={{ backgroundColor: t.swatches.accent }}
                    />
                    <span className="truncate">{t.name}</span>
                  </button>
                ))}
              </div>
              <div className="my-1 border-t border-[var(--noryth-border-subtle)]" />
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  openSettingsPage();
                }}
                className="flex w-full rounded px-2 py-1 text-left text-xs text-[var(--noryth-accent)] hover:bg-[var(--noryth-bg-hover)]"
              >
                Open Settings Page...
              </button>
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
