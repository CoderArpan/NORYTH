import { useEffect } from "react";

export interface ShortcutBinding {
  key: string;
  ctrlOrMeta?: boolean;
  shift?: boolean;
  handler: () => void;
}

const BLOCKED_WEBVIEW_SHORTCUTS = new Set(["p", "r"]);

export function useKeybindings(bindings: ShortcutBinding[]) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      const lowerKey = event.key.toLowerCase();

      // Prevent WebView2 native browser shortcuts (e.g., Ctrl+P print, Ctrl+R reload).
      if (mod && BLOCKED_WEBVIEW_SHORTCUTS.has(lowerKey)) {
        event.preventDefault();
      }

      for (const binding of bindings) {
        const keyMatches = lowerKey === binding.key.toLowerCase();
        const modMatches = Boolean(binding.ctrlOrMeta) === mod;
        const shiftMatches = Boolean(binding.shift) === event.shiftKey;
        if (keyMatches && modMatches && shiftMatches) {
          event.preventDefault();
          event.stopPropagation();
          binding.handler();
          return;
        }
      }
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [bindings]);
}
