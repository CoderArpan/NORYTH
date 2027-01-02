import type { ThemeMode } from "@noryth/shared-types";

export type ThemeCategory = "Dark" | "Light" | "High Contrast" | "Colorful" | "Classic";

export const THEME_CATEGORIES: ("All" | ThemeCategory)[] = [
  "All",
  "Dark",
  "Light",
  "High Contrast",
  "Colorful",
  "Classic",
];

const THEME_CATEGORY_MAP: Record<ThemeMode, ThemeCategory> = {
  dark: "Dark",
  midnight: "Dark",
  nord: "Classic",
  forest: "Colorful",
  amber: "Colorful",
  catppuccin: "Colorful",
  rose: "Colorful",
  dracula: "Classic",
  gruvbox: "Classic",
  solarized: "Classic",
  kanagawa: "Classic",
  everforest: "Classic",
  monokai: "Classic",
  zenburn: "Classic",
  vesper: "High Contrast",
  graphite: "High Contrast",
  tokyonight: "Colorful",
  ayu: "Classic",
  palenight: "Colorful",
  onedark: "Classic",
  githubdark: "High Contrast",
  nightowl: "Dark",
  cobalt: "High Contrast",
  moonlight: "Colorful",
  oxocarbon: "High Contrast",
  poimandres: "Colorful",
  horizon: "Colorful",
  sonokai: "Colorful",
  iceberg: "Dark",
  material: "Dark",
  kimbie: "Classic",
  copper: "Colorful",
  light: "Light",
  paper: "Light",
  alabaster: "High Contrast",
  latte: "Light",
  solarlight: "Classic",
  eink: "High Contrast",
};

export function matchesThemeCategory(theme: ThemeMeta, category: "All" | ThemeCategory): boolean {
  if (category === "All") return true;
  if (category === "Dark") return theme.isDark;
  if (category === "Light") return !theme.isDark;
  return THEME_CATEGORY_MAP[theme.id] === category;
}

export interface ThemeMeta {
  id: ThemeMode;
  name: string;
  description: string;
  isDark: boolean;
  swatches: {
    canvas: string;
    surface: string;
    accent: string;
    text: string;
  };
}

export const NORYTH_THEMES: ThemeMeta[] = [
  {
    id: "dark",
    name: "Obsidian Glass",
    description: "Deep carbon canvas with frosted platinum highlights",
    isDark: true,
    swatches: {
      canvas: "#090a0d",
      surface: "#181b24",
      accent: "#e4e4e7",
      text: "#f4f4f5",
    },
  },
  {
    id: "midnight",
    name: "Midnight Slate",
    description: "Cool indigo-slate with frosted silver accents",
    isDark: true,
    swatches: {
      canvas: "#0b0f17",
      surface: "#161f30",
      accent: "#cbd5e1",
      text: "#e2e8f0",
    },
  },
  {
    id: "nord",
    name: "Arctic Nord",
    description: "Calm polar-night slate with frost-teal accents",
    isDark: true,
    swatches: {
      canvas: "#242933",
      surface: "#3b4252",
      accent: "#88c0d0",
      text: "#eceff4",
    },
  },
  {
    id: "forest",
    name: "Emerald Dusk",
    description: "Deep forest charcoal with soft sage-mint highlights",
    isDark: true,
    swatches: {
      canvas: "#0a100d",
      surface: "#16221b",
      accent: "#6ee7b7",
      text: "#ecfdf5",
    },
  },
  {
    id: "amber",
    name: "Warm Amber",
    description: "Warm espresso charcoal with gold-sand accents",
    isDark: true,
    swatches: {
      canvas: "#110e0b",
      surface: "#231c15",
      accent: "#f59e0b",
      text: "#fef3c7",
    },
  },
  {
    id: "catppuccin",
    name: "Mocha Velvet",
    description: "Soft pastel mauve and lavender over deep mocha",
    isDark: true,
    swatches: {
      canvas: "#1e1e2e",
      surface: "#181825",
      accent: "#cba6f7",
      text: "#cdd6f4",
    },
  },
  {
    id: "rose",
    name: "Rosé Pine",
    description: "Muted plum-charcoal with warm rose-gold accents",
    isDark: true,
    swatches: {
      canvas: "#191724",
      surface: "#26233a",
      accent: "#ebbcba",
      text: "#e0def4",
    },
  },
  {
    id: "dracula",
    name: "Crimson Nocturne",
    description: "High-contrast twilight slate with violet highlights",
    isDark: true,
    swatches: {
      canvas: "#1b1a23",
      surface: "#2a2838",
      accent: "#bd93f9",
      text: "#f8f8f2",
    },
  },
  {
    id: "gruvbox",
    name: "Gruvbox Dark",
    description: "Retro earthy charcoal with warm ochre and cream",
    isDark: true,
    swatches: {
      canvas: "#1d2021",
      surface: "#32302f",
      accent: "#fe8019",
      text: "#ebdbb2",
    },
  },
  {
    id: "solarized",
    name: "Solarized Deep",
    description: "Precision teal-slate engineered for long sessions",
    isDark: true,
    swatches: {
      canvas: "#002b36",
      surface: "#073642",
      accent: "#b58900",
      text: "#eee8d5",
    },
  },
  {
    id: "kanagawa",
    name: "Kanagawa Wave",
    description: "Sumi-ink canvas with old-paper and autumn gold",
    isDark: true,
    swatches: {
      canvas: "#1f1f28",
      surface: "#2a2a37",
      accent: "#dca561",
      text: "#dcd7ba",
    },
  },
  {
    id: "everforest",
    name: "Everforest Soft",
    description: "Muted moss-charcoal with soft fern and warm cream",
    isDark: true,
    swatches: {
      canvas: "#272e33",
      surface: "#374145",
      accent: "#a7c080",
      text: "#d3c6aa",
    },
  },
  {
    id: "monokai",
    name: "Monokai Pro",
    description: "Warm studio graphite with crisp ivory and gold",
    isDark: true,
    swatches: {
      canvas: "#221f22",
      surface: "#383539",
      accent: "#ffd866",
      text: "#fcfcfa",
    },
  },
  {
    id: "zenburn",
    name: "Zenburn Calm",
    description: "Low-contrast matte charcoal for zero eye strain",
    isDark: true,
    swatches: {
      canvas: "#2f2f2f",
      surface: "#424242",
      accent: "#dfaf8f",
      text: "#dcdccc",
    },
  },
  {
    id: "vesper",
    name: "Vesper Carbon",
    description: "Pure studio black with warm peach-silver accents",
    isDark: true,
    swatches: {
      canvas: "#101010",
      surface: "#1e1e1e",
      accent: "#ffc799",
      text: "#e6e6e6",
    },
  },
  {
    id: "graphite",
    name: "Swiss Graphite",
    description: "Industrial Dieter Rams charcoal with signal orange",
    isDark: true,
    swatches: {
      canvas: "#161616",
      surface: "#262626",
      accent: "#ff5c00",
      text: "#f4f4f4",
    },
  },
  {
    id: "tokyonight",
    name: "Tokyo Night",
    description: "Deep indigo night sky with crisp periwinkle blue",
    isDark: true,
    swatches: {
      canvas: "#1a1b26",
      surface: "#24283b",
      accent: "#7aa2f7",
      text: "#c0caf5",
    },
  },
  {
    id: "ayu",
    name: "Ayu Mirage",
    description: "Refined midnight slate with warm saffron gold",
    isDark: true,
    swatches: {
      canvas: "#1f2430",
      surface: "#2c3242",
      accent: "#ffcc66",
      text: "#cbccc6",
    },
  },
  {
    id: "palenight",
    name: "Palenight",
    description: "Soft dusk violet-slate with muted orchid accents",
    isDark: true,
    swatches: {
      canvas: "#292d3e",
      surface: "#363c52",
      accent: "#c792ea",
      text: "#eeffff",
    },
  },
  {
    id: "onedark",
    name: "One Dark Pro",
    description: "Balanced studio slate with calm steel blue",
    isDark: true,
    swatches: {
      canvas: "#282c34",
      surface: "#21252b",
      accent: "#61afef",
      text: "#abb2bf",
    },
  },
  {
    id: "githubdark",
    name: "GitHub Dark",
    description: "Crisp obsidian-charcoal with clean azure highlights",
    isDark: true,
    swatches: {
      canvas: "#0d1117",
      surface: "#161b22",
      accent: "#58a6ff",
      text: "#e6edf3",
    },
  },
  {
    id: "nightowl",
    name: "Night Owl",
    description: "Deep ocean navy calibrated for late-night reading",
    isDark: true,
    swatches: {
      canvas: "#011627",
      surface: "#0b253a",
      accent: "#82aaff",
      text: "#d6deeb",
    },
  },
  {
    id: "cobalt",
    name: "Cobalt2",
    description: "Deep maritime blue with high-contrast amber gold",
    isDark: true,
    swatches: {
      canvas: "#193549",
      surface: "#122738",
      accent: "#ffc600",
      text: "#ffffff",
    },
  },
  {
    id: "moonlight",
    name: "Moonlight II",
    description: "Cool twilight navy with soft lavender-blue ink",
    isDark: true,
    swatches: {
      canvas: "#1e2030",
      surface: "#2f334d",
      accent: "#82aaff",
      text: "#c8d3f5",
    },
  },
  {
    id: "oxocarbon",
    name: "IBM Oxocarbon",
    description: "Precision carbon black with muted lilac highlights",
    isDark: true,
    swatches: {
      canvas: "#161616",
      surface: "#262626",
      accent: "#be95ff",
      text: "#f2f4f8",
    },
  },
  {
    id: "poimandres",
    name: "Poimandres",
    description: "Minimalist storm-slate with soft seafoam mint",
    isDark: true,
    swatches: {
      canvas: "#1b1e28",
      surface: "#252b37",
      accent: "#5de4c7",
      text: "#e4f0fb",
    },
  },
  {
    id: "horizon",
    name: "Horizon Dark",
    description: "Warm charcoal twilight with muted coral-rose",
    isDark: true,
    swatches: {
      canvas: "#1c1e26",
      surface: "#2e303e",
      accent: "#e95678",
      text: "#d5d8da",
    },
  },
  {
    id: "sonokai",
    name: "Sonokai Shusia",
    description: "Neutral dark ash with crisp crimson and gold",
    isDark: true,
    swatches: {
      canvas: "#2c2e34",
      surface: "#3b3e4a",
      accent: "#f85e84",
      text: "#e2e2e3",
    },
  },
  {
    id: "iceberg",
    name: "Iceberg Dark",
    description: "Cool winter night slate with muted glacier blue",
    isDark: true,
    swatches: {
      canvas: "#161821",
      surface: "#25293d",
      accent: "#84a0c6",
      text: "#c6c8d1",
    },
  },
  {
    id: "material",
    name: "Material Ocean",
    description: "Deep abyssal navy with soft periwinkle accents",
    isDark: true,
    swatches: {
      canvas: "#0f111a",
      surface: "#1f2233",
      accent: "#82aaff",
      text: "#a6accd",
    },
  },
  {
    id: "kimbie",
    name: "Kimbie Dark",
    description: "Warm sepia-espresso with amber and toasted sand",
    isDark: true,
    swatches: {
      canvas: "#221a0f",
      surface: "#362918",
      accent: "#f79a32",
      text: "#d3af86",
    },
  },
  {
    id: "copper",
    name: "Nocturne Copper",
    description: "Smoked umber charcoal with brushed terracotta",
    isDark: true,
    swatches: {
      canvas: "#181512",
      surface: "#29231e",
      accent: "#d97757",
      text: "#ede5dc",
    },
  },
  {
    id: "light",
    name: "Soft Neutral",
    description: "Calm daylight neutral with deep graphite accents",
    isDark: false,
    swatches: {
      canvas: "#eceef2",
      surface: "#f5f6f9",
      accent: "#27272a",
      text: "#18181b",
    },
  },
  {
    id: "paper",
    name: "Warm Paper",
    description: "Reading-friendly warm cream with espresso ink",
    isDark: false,
    swatches: {
      canvas: "#f5f1e8",
      surface: "#f8f5ee",
      accent: "#78350f",
      text: "#292524",
    },
  },
  {
    id: "alabaster",
    name: "Alabaster Light",
    description: "Minimalist studio white with crisp ink and cobalt",
    isDark: false,
    swatches: {
      canvas: "#f7f7f7",
      surface: "#ffffff",
      accent: "#325cc0",
      text: "#111111",
    },
  },
  {
    id: "latte",
    name: "Cream Latte",
    description: "Warm oat-milk daylight with terracotta accents",
    isDark: false,
    swatches: {
      canvas: "#eff1f5",
      surface: "#e6e9ef",
      accent: "#fe640b",
      text: "#4c4f69",
    },
  },
  {
    id: "solarlight",
    name: "Solarized Paper",
    description: "Classic warm parchment with burnt sienna highlights",
    isDark: false,
    swatches: {
      canvas: "#fdf6e3",
      surface: "#eee8d5",
      accent: "#cb4b16",
      text: "#073642",
    },
  },
  {
    id: "eink",
    name: "E-Ink Monochrome",
    description: "Distraction-free matte paper and pure charcoal ink",
    isDark: false,
    swatches: {
      canvas: "#f4f3ef",
      surface: "#ebe9e3",
      accent: "#171717",
      text: "#171717",
    },
  },
];

export function isDarkTheme(theme: ThemeMode): boolean {
  return NORYTH_THEMES.find((t) => t.id === theme)?.isDark ?? true;
}
