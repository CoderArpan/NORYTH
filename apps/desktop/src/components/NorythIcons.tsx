import type { SVGProps } from "react";
import type { IconPackId } from "@noryth/shared-types";
import { useWorkbenchStore } from "../stores/workbenchStore";

export interface IconPackMeta {
  id: IconPackId;
  name: string;
  description: string;
}

export const ICON_PACKS: IconPackMeta[] = [
  {
    id: "noryth",
    name: "NORYTH Prism",
    description: "Rounded frosted badges with balanced language accents",
  },
  {
    id: "minimal",
    name: "Monochrome Minimal",
    description: "Crisp distraction-free monochrome vector outlines",
  },
  {
    id: "symbols",
    name: "Sharp Symbols",
    description: "High-contrast geometric square tags with crisp borders",
  },
  {
    id: "vivid",
    name: "Material Vivid",
    description: "Rich filled folder and language pills with bright contrast",
  },
  {
    id: "pastel",
    name: "Catppuccin Pastel",
    description: "Soft pastel capsules and gentle semantic folder tones",
  },
  {
    id: "nordic",
    name: "Nordic Frost",
    description: "Cool glacier-slate monochrome blue across files and folders",
  },
  {
    id: "amber",
    name: "Warm Amber",
    description: "Toasted copper-gold and sand tones for warm dark themes",
  },
  {
    id: "blueprint",
    name: "CAD Blueprint",
    description: "Technical dashed-frame engineering markers in drafting ink",
  },
  {
    id: "terminal",
    name: "Terminal Matrix",
    description: "Monospace bracketed CLI tags in phosphor green",
  },
  {
    id: "outline",
    name: "Line Glyph",
    description: "Pure geometric file sheets with subtle language dot",
  },
  {
    id: "duotone",
    name: "Soft Duotone",
    description: "Two-tone translucent document sheets with folded corner",
  },
  {
    id: "brutalist",
    name: "Swiss Brutalist",
    description: "Hard 0px corners with bold 1.5px structural borders",
  },
  {
    id: "pill",
    name: "Capsule Pill",
    description: "Soft rounded-full translucent capsules with subtle glow",
  },
  {
    id: "eink",
    name: "E-Ink Paper",
    description: "Zero-color typographic ink badges for distraction-free reading",
  },
  {
    id: "ocean",
    name: "Deep Ocean",
    description: "Cool maritime teal, cobalt, and slate palette",
  },
  {
    id: "autumn",
    name: "Autumn Rust",
    description: "Earthy terracotta, ochre, and sage tones",
  },
];

type IconProps = SVGProps<SVGSVGElement>;

export function ExplorerVectorIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} {...props}>
      <rect
        x="3"
        y="4"
        width="10"
        height="13"
        rx="2"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M7 4V3a1.5 1.5 0 0 1 1.5-1.5h6A1.5 1.5 0 0 1 16 3v10.5A1.5 1.5 0 0 1 14.5 15H13"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M6 8.5h4M6 11.5h3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SearchVectorIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} {...props}>
      <circle
        cx="8.75"
        cy="8.75"
        r="5.25"
        fill="currentColor"
        fillOpacity="0.1"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="m12.75 12.75 4 4"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AiSparkVectorIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} {...props}>
      <path
        d="M10 2.2 11.9 7.1 16.8 9 11.9 10.9 10 15.8 8.1 10.9 3.2 9 8.1 7.1 10 2.2Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 13.5v3M14 15h3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SettingsVectorIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} {...props}>
      <path
        d="M8.5 2.5h3l.5 1.8a5.6 5.6 0 0 1 1.4.8l1.8-.6 1.5 2.6-1.3 1.3c.1.5.1 1 0 1.6l1.3 1.3-1.5 2.6-1.8-.6c-.4.3-.9.6-1.4.8l-.5 1.8h-3l-.5-1.8a5.6 5.6 0 0 1-1.4-.8l-1.8.6-1.5-2.6 1.3-1.3a5.8 5.8 0 0 1 0-1.6L3.3 7.1l1.5-2.6 1.8.6c.4-.3.9-.6 1.4-.8l.5-1.8Z"
        fill="currentColor"
        fillOpacity="0.1"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="10" r="2.35" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function TerminalVectorIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} {...props}>
      <rect
        x="2.5"
        y="3.5"
        width="15"
        height="13"
        rx="2.5"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="m6 7.5 3 2.5-3 2.5M10.5 12.5H14"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SidebarToggleVectorIcon({ className = "h-3.5 w-3.5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} {...props}>
      <rect
        x="2.5"
        y="3.5"
        width="15"
        height="13"
        rx="2.2"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M7.5 3.5v13" stroke="currentColor" strokeWidth="1.5" />
      <rect x="3.5" y="4.5" width="3.2" height="11" rx="0.8" fill="currentColor" fillOpacity="0.22" />
    </svg>
  );
}

export function MinimizeVectorIcon({ className = "h-3.5 w-3.5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} {...props}>
      <path d="M3.5 8.5h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function MaximizeVectorIcon({ className = "h-3.5 w-3.5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} {...props}>
      <rect
        x="3.25"
        y="3.25"
        width="9.5"
        height="9.5"
        rx="1.75"
        fill="currentColor"
        fillOpacity="0.08"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

export function CloseVectorIcon({ className = "h-3.5 w-3.5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} {...props}>
      <path
        d="m4.25 4.25 7.5 7.5M11.75 4.25l-7.5 7.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CollapseAllVectorIcon({ className = "h-3.5 w-3.5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} {...props}>
      <path
        d="M5 3.5 8 6.5l3-3M5 12.5 8 9.5l3 3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M3 8h10" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}

export function GitVectorIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} {...props}>
      <circle
        cx="6"
        cy="5"
        r="2"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle
        cx="6"
        cy="15"
        r="2"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle
        cx="14"
        cy="8"
        r="2"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M6 7v6M14 10c0 2.5-2 3.5-8 3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface FileBadgeSpec {
  label: string;
  color: string;
}

function getFileBadgeSpec(name: string): FileBadgeSpec {
  const lower = name.toLowerCase();
  if (lower.startsWith(".env")) return { label: "ENV", color: "#fbbf24" };
  if (lower === "dockerfile" || lower.startsWith("dockerfile."))
    return { label: "DK", color: "#38bdf8" };
  if (lower === ".gitignore" || lower === ".gitattributes")
    return { label: "GIT", color: "#fb7185" };
  if (lower === "cargo.toml" || lower === "cargo.lock")
    return { label: "RS", color: "#f97316" };
  if (lower === "package.json") return { label: "PKG", color: "#34d399" };

  const dot = lower.lastIndexOf(".");
  const ext = dot >= 0 ? lower.slice(dot + 1) : "";
  switch (ext) {
    case "ts":
      return { label: "TS", color: "#60a5fa" };
    case "tsx":
      return { label: "TX", color: "#818cf8" };
    case "js":
    case "mjs":
    case "cjs":
      return { label: "JS", color: "#facc15" };
    case "jsx":
      return { label: "JX", color: "#fbbf24" };
    case "rs":
      return { label: "RS", color: "#fb923c" };
    case "py":
      return { label: "PY", color: "#4ade80" };
    case "go":
      return { label: "GO", color: "#2dd4bf" };
    case "blood":
      return { label: "BL", color: "#f43f5e" };
    case "c":
    case "h":
      return { label: "C", color: "#93c5fd" };
    case "cpp":
    case "cc":
    case "hpp":
      return { label: "C+", color: "#a5b4fc" };
    case "java":
      return { label: "JV", color: "#f87171" };
    case "cs":
      return { label: "C#", color: "#a78bfa" };
    case "kt":
    case "kts":
      return { label: "KT", color: "#c084fc" };
    case "scala":
    case "sc":
      return { label: "SC", color: "#fb7185" };
    case "dart":
      return { label: "DT", color: "#38bdf8" };
    case "swift":
      return { label: "SW", color: "#fb923c" };
    case "rb":
    case "rake":
      return { label: "RB", color: "#f43f5e" };
    case "lua":
      return { label: "LU", color: "#60a5fa" };
    case "pl":
    case "pm":
      return { label: "PL", color: "#818cf8" };
    case "r":
    case "rmd":
      return { label: "R", color: "#60a5fa" };
    case "hs":
      return { label: "HS", color: "#a78bfa" };
    case "clj":
    case "cljs":
    case "cljc":
      return { label: "CL", color: "#4ade80" };
    case "erl":
    case "hrl":
      return { label: "ER", color: "#f43f5e" };
    case "jl":
      return { label: "JL", color: "#c084fc" };
    case "groovy":
    case "gradle":
      return { label: "GR", color: "#2dd4bf" };
    case "proto":
      return { label: "PB", color: "#38bdf8" };
    case "cmake":
      return { label: "CM", color: "#f87171" };
    case "diff":
    case "patch":
      return { label: "+-", color: "#fbbf24" };
    case "tex":
    case "sty":
      return { label: "TX", color: "#34d399" };
    case "ini":
    case "properties":
    case "conf":
      return { label: "CF", color: "#a78bfa" };
    case "md":
    case "mdx":
      return { label: "MD", color: "#c084fc" };
    case "json":
      return { label: "{}", color: "#fbbf24" };
    case "toml":
    case "yaml":
    case "yml":
      return { label: "CF", color: "#a78bfa" };
    case "css":
    case "scss":
      return { label: "CS", color: "#f472b6" };
    case "html":
      return { label: "<>", color: "#fb923c" };
    case "sql":
      return { label: "DB", color: "#34d399" };
    case "sh":
    case "ps1":
    case "bat":
      return { label: "$_", color: "#34d399" };
    case "png":
    case "jpg":
    case "jpeg":
    case "svg":
    case "webp":
      return { label: "IM", color: "#e879f9" };
    default:
      return { label: "", color: "var(--noryth-text-muted)" };
  }
}

function resolveFolderStyle(pack: IconPackId, name?: string): { color: string; fillOpacity: number } {
  const lower = (name ?? "").toLowerCase();
  const semanticColor = () => {
    if (lower === "src" || lower === "app") return "#60a5fa";
    if (lower === "tests" || lower === "test" || lower === "__tests__") return "#34d399";
    if (lower === "docs" || lower === "doc") return "#c084fc";
    if (lower === ".github" || lower === "scripts") return "#fb923c";
    if (lower === "components" || lower === "features") return "#38bdf8";
    return "#f59e0b";
  };

  switch (pack) {
    case "minimal":
    case "outline":
      return { color: "var(--noryth-text-secondary)", fillOpacity: 0.05 };
    case "eink":
      return { color: "var(--noryth-text-primary)", fillOpacity: 0.08 };
    case "vivid":
      return { color: semanticColor(), fillOpacity: 0.34 };
    case "pastel":
      return { color: "#cba6f7", fillOpacity: 0.24 };
    case "nordic":
      return { color: "#88c0d0", fillOpacity: 0.2 };
    case "amber":
      return { color: "#f59e0b", fillOpacity: 0.22 };
    case "blueprint":
      return { color: "#7dd3fc", fillOpacity: 0.1 };
    case "terminal":
      return { color: "#4ade80", fillOpacity: 0.14 };
    case "ocean":
      return { color: "#38bdf8", fillOpacity: 0.22 };
    case "autumn":
      return { color: "#d97757", fillOpacity: 0.24 };
    case "duotone":
      return { color: "var(--noryth-accent)", fillOpacity: 0.26 };
    default:
      return { color: "var(--noryth-accent)", fillOpacity: 0.16 };
  }
}

export function FolderTypeIcon({
  name,
  open = false,
  pack,
  className = "h-3.5 w-3.5 shrink-0",
}: {
  name?: string;
  open?: boolean;
  pack?: IconPackId;
  className?: string;
}) {
  const activePack = useWorkbenchStore((s) => s.settings.iconPack);
  const resolvedPack = pack ?? activePack;
  const { color, fillOpacity } = resolveFolderStyle(resolvedPack, name);

  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} style={{ color }}>
      {open ? (
        <>
          <path
            d="M1.75 4.25A1.25 1.25 0 0 1 3 3h3.1l1.2 1.4H13A1.25 1.25 0 0 1 14.25 5.65v1.1H3.2L1.75 12V4.25Z"
            fill="currentColor"
            fillOpacity={fillOpacity * 0.7}
            stroke="currentColor"
            strokeWidth={resolvedPack === "brutalist" ? "1.45" : "1.2"}
            strokeDasharray={resolvedPack === "blueprint" ? "2 1.2" : undefined}
            strokeLinejoin="round"
          />
          <path
            d="M2.9 6.75h11.35l-1.35 5.5a1 1 0 0 1-.97.75H2.4a.65.65 0 0 1-.63-.8l1.13-5.45Z"
            fill="currentColor"
            fillOpacity={fillOpacity}
            stroke="currentColor"
            strokeWidth={resolvedPack === "brutalist" ? "1.45" : "1.2"}
            strokeLinejoin="round"
          />
        </>
      ) : (
        <path
          d="M1.75 4.25A1.25 1.25 0 0 1 3 3h3.1l1.2 1.4H13A1.25 1.25 0 0 1 14.25 5.65v6.1A1.25 1.25 0 0 1 13 13H3a1.25 1.25 0 0 1-1.25-1.25v-7.5Z"
          fill="currentColor"
          fillOpacity={fillOpacity}
          stroke="currentColor"
          strokeWidth={resolvedPack === "brutalist" ? "1.45" : "1.2"}
          strokeDasharray={resolvedPack === "blueprint" ? "2 1.2" : undefined}
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function resolvePackColor(pack: IconPackId, baseColor: string): string {
  switch (pack) {
    case "nordic":
      return "#88c0d0";
    case "amber":
      return "#f59e0b";
    case "blueprint":
      return "#7dd3fc";
    case "terminal":
      return "#4ade80";
    case "eink":
      return "var(--noryth-text-primary)";
    case "ocean":
      return "#38bdf8";
    case "autumn":
      return "#d97757";
    case "pastel":
      return `color-mix(in srgb, ${baseColor} 65%, #f5e0dc)`;
    default:
      return baseColor;
  }
}

export function FileTypeIcon({
  name,
  pack,
  className = "h-3.5 w-3.5 shrink-0",
}: {
  name: string;
  pack?: IconPackId;
  className?: string;
}) {
  const activePack = useWorkbenchStore((s) => s.settings.iconPack);
  const resolvedPack = pack ?? activePack;
  const { label, color: rawColor } = getFileBadgeSpec(name);
  const color = resolvePackColor(resolvedPack, rawColor);

  if (resolvedPack === "minimal" || resolvedPack === "outline" || resolvedPack === "duotone" || !label) {
    return (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        className={className}
        style={{ color: resolvedPack === "minimal" ? "var(--noryth-text-muted)" : color }}
      >
        <path
          d="M3.5 2.5h5.75L12.5 5.75V13.5a1 1 0 0 1-1 1h-8a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1Z"
          fill="currentColor"
          fillOpacity={resolvedPack === "duotone" ? 0.2 : 0.06}
          stroke="currentColor"
          strokeWidth="1.25"
        />
        {resolvedPack === "duotone" && (
          <path d="M9 2.5v3.5h3.5" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        )}
        {resolvedPack === "outline" && label && (
          <circle cx="8" cy="9.5" r="2" fill="currentColor" />
        )}
        {resolvedPack === "minimal" && label && (
          <path d="M5.5 8.5h5M5.5 11h3.5" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
        )}
      </svg>
    );
  }

  if (resolvedPack === "vivid") {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full font-mono text-[7.5px] font-bold leading-none tracking-tighter ${className}`}
        style={{ color: "#090a0d", backgroundColor: color }}
      >
        {label}
      </span>
    );
  }

  if (resolvedPack === "terminal") {
    return (
      <span
        className={`inline-flex items-center justify-center font-mono text-[8px] font-bold leading-none tracking-tighter ${className}`}
        style={{ color }}
      >
        [{label.slice(0, 1)}]
      </span>
    );
  }

  const radiusClass =
    resolvedPack === "pill" || resolvedPack === "pastel"
      ? "rounded-full"
      : resolvedPack === "brutalist"
        ? "rounded-none"
        : resolvedPack === "symbols" || resolvedPack === "blueprint"
          ? "rounded-[2px]"
          : "rounded-[4px]";

  const borderStyle = resolvedPack === "blueprint" ? "dashed" : "solid";
  const borderWidth = resolvedPack === "brutalist" ? "1.5px" : "1px";
  const bgOpacity =
    resolvedPack === "symbols" || resolvedPack === "blueprint" || resolvedPack === "eink"
      ? "0%"
      : resolvedPack === "pastel" || resolvedPack === "pill"
        ? "18%"
        : "13%";
  const borderOpacity =
    resolvedPack === "brutalist" || resolvedPack === "eink"
      ? "75%"
      : resolvedPack === "symbols" || resolvedPack === "blueprint"
        ? "60%"
        : "34%";

  return (
    <span
      className={`inline-flex items-center justify-center font-mono text-[7.5px] font-bold leading-none tracking-tighter ${radiusClass} ${className}`}
      style={{
        color,
        borderStyle,
        borderWidth,
        borderColor: `color-mix(in srgb, ${color} ${borderOpacity}, transparent)`,
        backgroundColor: `color-mix(in srgb, ${color} ${bgOpacity}, transparent)`,
      }}
    >
      {label}
    </span>
  );
}
