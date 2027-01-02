import { Sliders } from "lucide-react";
import { Button } from "@noryth/design-system";
import { ICON_PACKS } from "../../components/NorythIcons";
import { useWorkbenchStore } from "../../stores/workbenchStore";
import { NORYTH_THEMES } from "./themes";

export function SettingsPanel() {
  const { settings, updateSettings, openSettingsPage } = useWorkbenchStore();

  return (
    <div className="noryth-fade-slide flex h-full flex-col select-none">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--noryth-border-subtle)] px-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--noryth-text-secondary)]">
          Settings
        </span>
        <Button size="sm" variant="ghost" onClick={openSettingsPage} title="Open Full Settings (Ctrl+,)">
          <Sliders className="h-3 w-3" />
          Full Page
        </Button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-3 text-xs">
        <div className="space-y-1.5">
          <label className="block font-medium text-[var(--noryth-text-secondary)]">Theme</label>
          <div className="grid grid-cols-2 gap-1.5">
            {NORYTH_THEMES.map((theme) => (
              <button
                key={theme.id}
                type="button"
                onClick={() => void updateSettings({ ...settings, theme: theme.id })}
                className={`flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-left transition-colors ${
                  settings.theme === theme.id
                    ? "border-[var(--noryth-accent)] bg-[var(--noryth-accent-muted)] font-medium text-[var(--noryth-text-primary)]"
                    : "border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] text-[var(--noryth-text-secondary)] hover:border-[var(--noryth-border-strong)]"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/20"
                  style={{ backgroundColor: theme.swatches.accent }}
                />
                <span className="truncate text-[11px]">{theme.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block font-medium text-[var(--noryth-text-secondary)]">Icon Pack</label>
          <div className="grid grid-cols-2 gap-1.5">
            {ICON_PACKS.map((pack) => (
              <button
                key={pack.id}
                type="button"
                onClick={() => void updateSettings({ ...settings, iconPack: pack.id })}
                className={`rounded-md border px-2 py-1.5 text-left text-[11px] transition-colors ${
                  settings.iconPack === pack.id
                    ? "border-[var(--noryth-accent)] bg-[var(--noryth-accent-muted)] font-medium text-[var(--noryth-text-primary)]"
                    : "border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] text-[var(--noryth-text-secondary)] hover:border-[var(--noryth-border-strong)]"
                }`}
              >
                <span className="block truncate">{pack.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="font-medium text-[var(--noryth-text-secondary)]">Font Size</label>
            <span className="font-mono text-[var(--noryth-accent)]">{settings.fontSize}px</span>
          </div>
          <input
            type="range"
            min={10}
            max={24}
            value={settings.fontSize}
            onChange={(e) =>
              void updateSettings({ ...settings, fontSize: Number(e.target.value) })
            }
            className="w-full accent-[var(--noryth-accent)]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block font-medium text-[var(--noryth-text-secondary)]">Tab Size</label>
          <div className="grid grid-cols-3 gap-1.5">
            {[2, 4, 8].map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => void updateSettings({ ...settings, tabSize: size })}
                className={`rounded-md border px-2 py-1 font-mono transition-colors ${
                  settings.tabSize === size
                    ? "border-[var(--noryth-accent)] bg-[var(--noryth-accent-muted)] text-[var(--noryth-text-primary)]"
                    : "border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] text-[var(--noryth-text-secondary)]"
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 border-t border-[var(--noryth-border-subtle)] pt-3">
          {[
            { key: "wordWrap" as const, label: "Word Wrap" },
            { key: "lineNumbers" as const, label: "Line Numbers" },
            { key: "insertSpaces" as const, label: "Insert Spaces" },
            { key: "autoSave" as const, label: "Auto Save" },
          ].map(({ key, label }) => (
            <label key={key} className="flex cursor-pointer items-center justify-between">
              <span className="text-[var(--noryth-text-secondary)]">{label}</span>
              <input
                type="checkbox"
                checked={settings[key]}
                onChange={(e) => void updateSettings({ ...settings, [key]: e.target.checked })}
                className="h-3.5 w-3.5 accent-[var(--noryth-accent)]"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
