import { useMemo, useState } from "react";
import { Check, Keyboard, Palette, RotateCcw, Search, Sliders, X } from "lucide-react";
import type { EditorSettings } from "@noryth/shared-types";
import { Button } from "@noryth/design-system";
import { FileTypeIcon, FolderTypeIcon, ICON_PACKS } from "../../components/NorythIcons";
import { useWorkbenchStore } from "../../stores/workbenchStore";
import {
  NORYTH_THEMES,
  THEME_CATEGORIES,
  matchesThemeCategory,
  type ThemeCategory,
} from "./themes";

type SettingsSection = "all" | "appearance" | "editor" | "shortcuts";

const DEFAULT_RESET_SETTINGS: EditorSettings = {
  theme: "dark",
  iconPack: "noryth",
  fontSize: 14,
  tabSize: 2,
  wordWrap: false,
  lineNumbers: true,
  insertSpaces: true,
  autoSave: false,
};

const SHORTCUTS = [
  { keys: "Ctrl + P", action: "Quick Open File" },
  { keys: "Ctrl + Shift + P", action: "Command Palette" },
  { keys: "Ctrl + ,", action: "Open Settings Page" },
  { keys: "Ctrl + B", action: "Toggle Sidebar" },
  { keys: "Ctrl + Shift + F", action: "Search Workspace Files" },
  { keys: "Ctrl + Shift + A", action: "Open NORYTH AI" },
  { keys: "Ctrl + J", action: "Toggle Terminal Panel" },
  { keys: "Ctrl + O", action: "Open Workspace Folder" },
  { keys: "Ctrl + S", action: "Save Active File" },
  { keys: "Ctrl + W", action: "Close Active Tab" },
];

export function SettingsPage() {
  const { settings, updateSettings, closeSettingsPage } = useWorkbenchStore();
  const [section, setSection] = useState<SettingsSection>("all");
  const [themeCategory, setThemeCategory] = useState<"All" | ThemeCategory>("All");
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();

  const matches = useMemo(
    () => (text: string) => !q || text.toLowerCase().includes(q),
    [q],
  );

  const showAppearance =
    (section === "all" || section === "appearance") &&
    (matches("theme appearance color icon pack dark light nord midnight forest amber obsidian") ||
      NORYTH_THEMES.some((t) => matches(`${t.name} ${t.description}`)) ||
      ICON_PACKS.some((p) => matches(`${p.name} ${p.description}`)));

  const showEditor =
    (section === "all" || section === "editor") &&
    matches("editor font size tab indentation word wrap line numbers spaces formatting");

  const showShortcuts =
    (section === "all" || section === "shortcuts") &&
    (matches("keyboard shortcuts keybindings") ||
      SHORTCUTS.some((s) => matches(`${s.keys} ${s.action}`)));

  const indentPreview = settings.insertSpaces
    ? " ".repeat(settings.tabSize)
    : "\t";

  return (
    <div className="noryth-fade-slide flex h-full flex-col bg-[var(--noryth-bg-canvas)] select-none">
      {/* Top Bar */}
      <div className="noryth-glass flex h-12 shrink-0 items-center justify-between border-b border-[var(--noryth-border-subtle)] px-5">
        <div className="flex items-center gap-2.5">
          <Sliders className="h-4 w-4 text-[var(--noryth-accent)]" />
          <h1 className="text-sm font-semibold tracking-tight text-[var(--noryth-text-primary)]">
            Settings
          </h1>
          <span className="rounded border border-[var(--noryth-border-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--noryth-text-muted)]">
            Ctrl+,
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-60">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--noryth-text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter settings..."
              className="w-full rounded-lg border border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-elevated)] py-1.5 pl-8 pr-2.5 text-xs text-[var(--noryth-text-primary)] placeholder:text-[var(--noryth-text-muted)] focus:border-[var(--noryth-accent)] focus:outline-none"
            />
          </div>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => void updateSettings(DEFAULT_RESET_SETTINGS)}
            title="Reset all settings to defaults"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>

          <button
            type="button"
            onClick={closeSettingsPage}
            title="Close Settings"
            className="rounded-lg p-1.5 text-[var(--noryth-text-secondary)] transition-colors hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Category Rail */}
        <nav className="w-48 shrink-0 border-r border-[var(--noryth-border-subtle)] p-3">
          <div className="space-y-1 text-xs">
            {(
              [
                { id: "all", label: "All Settings", icon: Sliders },
                { id: "appearance", label: "Themes & Look", icon: Palette },
                { id: "editor", label: "Editor & Format", icon: Sliders },
                { id: "shortcuts", label: "Shortcuts", icon: Keyboard },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                  section === id
                    ? "bg-[var(--noryth-accent-muted)] font-medium text-[var(--noryth-text-primary)]"
                    : "text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-[var(--noryth-accent)]" />
                {label}
              </button>
            ))}
          </div>
        </nav>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-3xl space-y-8">
            {/* Appearance & Themes */}
            {showAppearance && (
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--noryth-text-primary)]">
                      Color Theme
                    </h2>
                    <p className="text-xs text-[var(--noryth-text-muted)]">
                      Choose a Liquid Glass workspace and syntax theme. Persisted automatically.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {THEME_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setThemeCategory(cat)}
                        className={`rounded-md border px-2 py-1 text-[11px] transition-colors ${
                          themeCategory === cat
                            ? "border-[var(--noryth-accent)] bg-[var(--noryth-accent-muted)] font-medium text-[var(--noryth-text-primary)]"
                            : "border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-surface)] text-[var(--noryth-text-secondary)] hover:border-[var(--noryth-border-strong)]"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {NORYTH_THEMES.filter((t) => matchesThemeCategory(t, themeCategory)).map((theme) => {
                    const active = settings.theme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => void updateSettings({ ...settings, theme: theme.id })}
                        className={`group relative flex flex-col rounded-xl border p-3 text-left transition-all ${
                          active
                            ? "border-[var(--noryth-accent)] bg-[var(--noryth-accent-muted)] shadow-sm"
                            : "border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-surface)] hover:border-[var(--noryth-border-strong)]"
                        }`}
                      >
                        <div className="mb-2.5 flex items-center justify-between">
                          <div
                            className="flex h-7 w-20 items-center gap-1 rounded-md border border-white/10 px-1.5"
                            style={{ backgroundColor: theme.swatches.canvas }}
                          >
                            <span
                              className="h-3.5 w-3.5 rounded-sm"
                              style={{ backgroundColor: theme.swatches.surface }}
                            />
                            <span
                              className="h-3.5 w-3.5 rounded-sm"
                              style={{ backgroundColor: theme.swatches.accent }}
                            />
                            <span
                              className="h-3.5 w-3.5 rounded-sm"
                              style={{ backgroundColor: theme.swatches.text }}
                            />
                          </div>
                          {active && (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--noryth-accent)] text-[var(--noryth-accent-foreground)]">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-[var(--noryth-text-primary)]">
                            {theme.name}
                          </span>
                          <span className="rounded bg-[var(--noryth-bg-hover)] px-1 py-0.5 text-[9px] uppercase text-[var(--noryth-text-muted)]">
                            {theme.isDark ? "Dark" : "Light"}
                          </span>
                        </div>
                        <span className="mt-1 text-[11px] leading-snug text-[var(--noryth-text-secondary)]">
                          {theme.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Icon Packs */}
            {showAppearance && (
              <section className="space-y-3">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--noryth-text-primary)]">
                    File & Folder Icon Pack
                  </h2>
                  <p className="text-xs text-[var(--noryth-text-muted)]">
                    Applies across Explorer tree, Editor tabs, Search results, and Source Control.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {ICON_PACKS.map((pack) => {
                    const active = settings.iconPack === pack.id;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => void updateSettings({ ...settings, iconPack: pack.id })}
                        className={`flex flex-col rounded-xl border p-3 text-left transition-all ${
                          active
                            ? "border-[var(--noryth-accent)] bg-[var(--noryth-accent-muted)] shadow-sm"
                            : "border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-surface)] hover:border-[var(--noryth-border-strong)]"
                        }`}
                      >
                        <div className="mb-2.5 flex items-center justify-between">
                          <div className="flex items-center gap-2 rounded-md border border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] px-2 py-1">
                            <FolderTypeIcon name="src" open pack={pack.id} className="h-4 w-4" />
                            <FileTypeIcon name="main.rs" pack={pack.id} className="h-4 w-4" />
                            <FileTypeIcon name="App.tsx" pack={pack.id} className="h-4 w-4" />
                            <FileTypeIcon name="README.md" pack={pack.id} className="h-4 w-4" />
                            <FileTypeIcon name="Cargo.toml" pack={pack.id} className="h-4 w-4" />
                          </div>
                          {active && (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--noryth-accent)] text-[var(--noryth-accent-foreground)]">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-semibold text-[var(--noryth-text-primary)]">
                          {pack.name}
                        </span>
                        <span className="mt-1 text-[11px] leading-snug text-[var(--noryth-text-secondary)]">
                          {pack.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Editor & Formatting */}
            {showEditor && (
              <section className="space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--noryth-text-primary)]">
                    Editor & Formatting
                  </h2>
                  <p className="text-xs text-[var(--noryth-text-muted)]">
                    Configure typography, indentation, and CodeMirror behavior.
                  </p>
                </div>

                <div className="noryth-glass divide-y divide-[var(--noryth-border-subtle)] rounded-xl border border-[var(--noryth-border-subtle)]">
                  {/* Font Size */}
                  <div className="flex flex-wrap items-center justify-between gap-4 p-4">
                    <div>
                      <div className="text-xs font-medium text-[var(--noryth-text-primary)]">
                        Font Size
                      </div>
                      <div className="text-[11px] text-[var(--noryth-text-muted)]">
                        Controls editor font size in pixels (10–32px)
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={10}
                        max={28}
                        value={settings.fontSize}
                        onChange={(e) =>
                          void updateSettings({ ...settings, fontSize: Number(e.target.value) })
                        }
                        className="w-36 accent-[var(--noryth-accent)]"
                      />
                      <span className="w-12 rounded-md border border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] py-1 text-center font-mono text-xs text-[var(--noryth-text-primary)]">
                        {settings.fontSize}px
                      </span>
                    </div>
                  </div>

                  {/* Tab Size */}
                  <div className="flex flex-wrap items-center justify-between gap-4 p-4">
                    <div>
                      <div className="text-xs font-medium text-[var(--noryth-text-primary)]">
                        Tab Size
                      </div>
                      <div className="text-[11px] text-[var(--noryth-text-muted)]">
                        Number of spaces per indentation level
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      {[2, 4, 8].map((size) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => void updateSettings({ ...settings, tabSize: size })}
                          className={`rounded-md border px-3 py-1 font-mono text-xs transition-colors ${
                            settings.tabSize === size
                              ? "border-[var(--noryth-accent)] bg-[var(--noryth-accent-muted)] font-medium text-[var(--noryth-text-primary)]"
                              : "border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] text-[var(--noryth-text-secondary)] hover:border-[var(--noryth-border-strong)]"
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Boolean toggles */}
                  {(
                    [
                      {
                        key: "wordWrap",
                        title: "Word Wrap",
                        desc: "Wrap long lines within the editor viewport instead of horizontal scrolling",
                      },
                      {
                        key: "lineNumbers",
                        title: "Line Numbers",
                        desc: "Display line numbers in the editor gutter",
                      },
                      {
                        key: "insertSpaces",
                        title: "Insert Spaces",
                        desc: "Insert spaces when pressing Tab instead of raw tab characters",
                      },
                      {
                        key: "autoSave",
                        title: "Auto Save",
                        desc: "Automatically save modified files after a short pause (1.2s)",
                      },
                    ] as const
                  ).map(({ key, title, desc }) => (
                    <label
                      key={key}
                      className="flex cursor-pointer items-center justify-between gap-4 p-4 hover:bg-[var(--noryth-bg-hover)]"
                    >
                      <div>
                        <div className="text-xs font-medium text-[var(--noryth-text-primary)]">
                          {title}
                        </div>
                        <div className="text-[11px] text-[var(--noryth-text-muted)]">{desc}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings[key]}
                        onChange={(e) =>
                          void updateSettings({ ...settings, [key]: e.target.checked })
                        }
                        className="h-4 w-4 accent-[var(--noryth-accent)]"
                      />
                    </label>
                  ))}
                </div>

                {/* Live Preview */}
                <div className="rounded-xl border border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-surface)] p-3">
                  <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-wider text-[var(--noryth-text-muted)]">
                    <span>Live Editor Preview</span>
                    <span>
                      {settings.fontSize}px · {settings.insertSpaces ? "Spaces" : "Tabs"}:{" "}
                      {settings.tabSize} · Wrap: {settings.wordWrap ? "On" : "Off"}
                    </span>
                  </div>
                  <pre
                    style={{ fontSize: `${settings.fontSize}px` }}
                    className={`overflow-x-auto rounded-lg border border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] p-3 font-mono leading-relaxed text-[var(--noryth-text-primary)] ${
                      settings.wordWrap ? "whitespace-pre-wrap" : "whitespace-pre"
                    }`}
                  >
                    {[
                      `fn greet(name: &str) {`,
                      `${indentPreview}println!("Welcome to NORYTH, {}", name);`,
                      `}`,
                    ].map((line, i) => (
                      <div key={i} className="flex">
                        {settings.lineNumbers && (
                          <span className="mr-4 select-none text-[var(--noryth-text-muted)]">
                            {i + 1}
                          </span>
                        )}
                        <span>{line}</span>
                      </div>
                    ))}
                  </pre>
                </div>
              </section>
            )}

            {/* Icon Packs */}
            {showAppearance && (
              <section className="space-y-3">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--noryth-text-primary)]">
                    File & Folder Icon Pack
                  </h2>
                  <p className="text-xs text-[var(--noryth-text-muted)]">
                    Applies across Explorer tree, Editor tabs, Search results, and Source Control.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {ICON_PACKS.map((pack) => {
                    const active = settings.iconPack === pack.id;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => void updateSettings({ ...settings, iconPack: pack.id })}
                        className={`flex flex-col rounded-xl border p-3 text-left transition-all ${
                          active
                            ? "border-[var(--noryth-accent)] bg-[var(--noryth-accent-muted)] shadow-sm"
                            : "border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-surface)] hover:border-[var(--noryth-border-strong)]"
                        }`}
                      >
                        <div className="mb-2.5 flex items-center justify-between">
                          <div className="flex items-center gap-2 rounded-md border border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] px-2 py-1">
                            <FolderTypeIcon name="src" open pack={pack.id} className="h-4 w-4" />
                            <FileTypeIcon name="main.rs" pack={pack.id} className="h-4 w-4" />
                            <FileTypeIcon name="App.tsx" pack={pack.id} className="h-4 w-4" />
                            <FileTypeIcon name="README.md" pack={pack.id} className="h-4 w-4" />
                            <FileTypeIcon name="Cargo.toml" pack={pack.id} className="h-4 w-4" />
                          </div>
                          {active && (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--noryth-accent)] text-[var(--noryth-accent-foreground)]">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-semibold text-[var(--noryth-text-primary)]">
                          {pack.name}
                        </span>
                        <span className="mt-1 text-[11px] leading-snug text-[var(--noryth-text-secondary)]">
                          {pack.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Keyboard Shortcuts */}
            {showShortcuts && (
              <section className="space-y-3">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--noryth-text-primary)]">
                    Keyboard Shortcuts
                  </h2>
                  <p className="text-xs text-[var(--noryth-text-muted)]">
                    Core workbench keybindings (use Cmd instead of Ctrl on macOS).
                  </p>
                </div>

                <div className="noryth-glass divide-y divide-[var(--noryth-border-subtle)] rounded-xl border border-[var(--noryth-border-subtle)]">
                  {SHORTCUTS.filter((s) => matches(`${s.keys} ${s.action}`)).map((s) => (
                    <div key={s.keys} className="flex items-center justify-between px-4 py-2.5">
                      <span className="text-xs text-[var(--noryth-text-secondary)]">{s.action}</span>
                      <kbd className="rounded border border-[var(--noryth-border-strong)] bg-[var(--noryth-bg-canvas)] px-2 py-0.5 font-mono text-[11px] text-[var(--noryth-text-primary)]">
                        {s.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Icon Packs */}
            {showAppearance && (
              <section className="space-y-3">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--noryth-text-primary)]">
                    File & Folder Icon Pack
                  </h2>
                  <p className="text-xs text-[var(--noryth-text-muted)]">
                    Applies across Explorer tree, Editor tabs, Search results, and Source Control.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {ICON_PACKS.map((pack) => {
                    const active = settings.iconPack === pack.id;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => void updateSettings({ ...settings, iconPack: pack.id })}
                        className={`flex flex-col rounded-xl border p-3 text-left transition-all ${
                          active
                            ? "border-[var(--noryth-accent)] bg-[var(--noryth-accent-muted)] shadow-sm"
                            : "border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-surface)] hover:border-[var(--noryth-border-strong)]"
                        }`}
                      >
                        <div className="mb-2.5 flex items-center justify-between">
                          <div className="flex items-center gap-2 rounded-md border border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] px-2 py-1">
                            <FolderTypeIcon name="src" open pack={pack.id} className="h-4 w-4" />
                            <FileTypeIcon name="main.rs" pack={pack.id} className="h-4 w-4" />
                            <FileTypeIcon name="App.tsx" pack={pack.id} className="h-4 w-4" />
                            <FileTypeIcon name="README.md" pack={pack.id} className="h-4 w-4" />
                            <FileTypeIcon name="Cargo.toml" pack={pack.id} className="h-4 w-4" />
                          </div>
                          {active && (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--noryth-accent)] text-[var(--noryth-accent-foreground)]">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-semibold text-[var(--noryth-text-primary)]">
                          {pack.name}
                        </span>
                        <span className="mt-1 text-[11px] leading-snug text-[var(--noryth-text-secondary)]">
                          {pack.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {!showAppearance && !showEditor && !showShortcuts && (
              <div className="rounded-xl border border-[var(--noryth-border-subtle)] p-8 text-center text-xs text-[var(--noryth-text-muted)]">
                No settings match "{query}".
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
