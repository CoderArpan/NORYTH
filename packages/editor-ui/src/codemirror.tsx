import { useEffect, useRef } from "react";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from "@codemirror/autocomplete";
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import {
  bracketMatching,
  defaultHighlightStyle,
  HighlightStyle,
  indentUnit,
  LanguageDescription,
  StreamLanguage,
  syntaxHighlighting,
} from "@codemirror/language";
import { tags } from "@lezer/highlight";
import { searchKeymap, highlightSelectionMatches } from "@codemirror/search";
import { oneDarkHighlightStyle } from "@codemirror/theme-one-dark";
import { rust } from "@codemirror/lang-rust";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { python } from "@codemirror/lang-python";
import { yaml } from "@codemirror/lang-yaml";
import { cpp } from "@codemirror/lang-cpp";
import { go } from "@codemirror/lang-go";
import { java } from "@codemirror/lang-java";
import { php } from "@codemirror/lang-php";
import { sql } from "@codemirror/lang-sql";
import { xml } from "@codemirror/lang-xml";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import { toml } from "@codemirror/legacy-modes/mode/toml";
import { dockerFile } from "@codemirror/legacy-modes/mode/dockerfile";
import { csharp, dart, kotlin, objectiveC, scala } from "@codemirror/legacy-modes/mode/clike";
import { swift } from "@codemirror/legacy-modes/mode/swift";
import { ruby } from "@codemirror/legacy-modes/mode/ruby";
import { lua } from "@codemirror/legacy-modes/mode/lua";
import { perl } from "@codemirror/legacy-modes/mode/perl";
import { r } from "@codemirror/legacy-modes/mode/r";
import { haskell } from "@codemirror/legacy-modes/mode/haskell";
import { clojure } from "@codemirror/legacy-modes/mode/clojure";
import { erlang } from "@codemirror/legacy-modes/mode/erlang";
import { julia } from "@codemirror/legacy-modes/mode/julia";
import { groovy } from "@codemirror/legacy-modes/mode/groovy";
import { powerShell } from "@codemirror/legacy-modes/mode/powershell";
import { cmake } from "@codemirror/legacy-modes/mode/cmake";
import { protobuf } from "@codemirror/legacy-modes/mode/protobuf";
import { properties } from "@codemirror/legacy-modes/mode/properties";
import { diff } from "@codemirror/legacy-modes/mode/diff";
import { nginx } from "@codemirror/legacy-modes/mode/nginx";
import { stex } from "@codemirror/legacy-modes/mode/stex";
import type { LanguageId, ThemeMode } from "@noryth/shared-types";
import type { NorythEditorProps } from "./abstraction";
import { createCompletionSource } from "./completions";

const markdownCodeLanguages = [
  LanguageDescription.of({ name: "rust", alias: ["rs"], support: rust() }),
  LanguageDescription.of({
    name: "typescript",
    alias: ["ts", "tsx"],
    support: javascript({ typescript: true, jsx: true }),
  }),
  LanguageDescription.of({
    name: "javascript",
    alias: ["js", "jsx"],
    support: javascript({ jsx: true }),
  }),
  LanguageDescription.of({ name: "json", support: json() }),
  LanguageDescription.of({ name: "html", support: html() }),
  LanguageDescription.of({ name: "css", support: css() }),
  LanguageDescription.of({ name: "python", alias: ["py"], support: python() }),
  LanguageDescription.of({ name: "yaml", alias: ["yml"], support: yaml() }),
  LanguageDescription.of({ name: "go", support: go() }),
  LanguageDescription.of({ name: "sql", support: sql() }),
];

const norythMarkdownHighlight = HighlightStyle.define([
  { tag: tags.heading1, fontWeight: "700", fontSize: "1.35em" },
  { tag: tags.heading2, fontWeight: "700", fontSize: "1.2em" },
  { tag: tags.heading3, fontWeight: "600", fontSize: "1.08em" },
  { tag: [tags.heading4, tags.heading5, tags.heading6], fontWeight: "600" },
  { tag: tags.strong, fontWeight: "700" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  { tag: [tags.link, tags.url], textDecoration: "underline", opacity: "0.88" },
  { tag: tags.quote, fontStyle: "italic", opacity: "0.78" },
  {
    tag: tags.monospace,
    fontFamily: "var(--noryth-font-mono)",
    backgroundColor: "var(--noryth-accent-muted)",
    borderRadius: "3px",
  },
]);

export function languageExtension(language: LanguageId): Extension {
  switch (language) {
    case "rust":
      return rust();
    case "typescript":
      return javascript({ typescript: true, jsx: false });
    case "tsx":
      return javascript({ typescript: true, jsx: true });
    case "javascript":
      return javascript({ typescript: false, jsx: false });
    case "jsx":
      return javascript({ typescript: false, jsx: true });
    case "python":
      return python();
    case "go":
      return go();
    case "cpp":
      return cpp();
    case "java":
      return java();
    case "csharp":
      return StreamLanguage.define(csharp);
    case "kotlin":
      return StreamLanguage.define(kotlin);
    case "scala":
      return StreamLanguage.define(scala);
    case "dart":
      return StreamLanguage.define(dart);
    case "objectivec":
      return StreamLanguage.define(objectiveC);
    case "swift":
      return StreamLanguage.define(swift);
    case "ruby":
      return StreamLanguage.define(ruby);
    case "lua":
      return StreamLanguage.define(lua);
    case "perl":
      return StreamLanguage.define(perl);
    case "r":
      return StreamLanguage.define(r);
    case "haskell":
      return StreamLanguage.define(haskell);
    case "clojure":
      return StreamLanguage.define(clojure);
    case "erlang":
      return StreamLanguage.define(erlang);
    case "julia":
      return StreamLanguage.define(julia);
    case "groovy":
      return StreamLanguage.define(groovy);
    case "php":
      return php();
    case "sql":
      return sql();
    case "json":
      return json();
    case "markdown":
      return [
        markdown({ base: markdownLanguage, codeLanguages: markdownCodeLanguages }),
        syntaxHighlighting(norythMarkdownHighlight),
      ];
    case "html":
      return html();
    case "css":
      return css();
    case "xml":
      return xml();
    case "toml":
      return StreamLanguage.define(toml);
    case "yaml":
      return yaml();
    case "shell":
      return StreamLanguage.define(shell);
    case "powershell":
      return StreamLanguage.define(powerShell);
    case "dockerfile":
      return StreamLanguage.define(dockerFile);
    case "cmake":
      return StreamLanguage.define(cmake);
    case "protobuf":
      return StreamLanguage.define(protobuf);
    case "properties":
      return StreamLanguage.define(properties);
    case "diff":
      return StreamLanguage.define(diff);
    case "nginx":
      return StreamLanguage.define(nginx);
    case "latex":
      return StreamLanguage.define(stex);
    default:
      return [];
  }
}

const LIGHT_THEMES = new Set<ThemeMode>([
  "light",
  "paper",
  "alabaster",
  "latte",
  "solarlight",
  "eink",
]);

export function themeExtension(theme: ThemeMode, fontSize: number): Extension {
  const isDark = !LIGHT_THEMES.has(theme);
  const base = EditorView.theme(
    {
      "&": {
        height: "100%",
        fontSize: `${fontSize}px`,
        fontFamily: "var(--noryth-font-mono)",
        backgroundColor: "var(--noryth-bg-canvas)",
        color: "var(--noryth-text-primary)",
      },
      ".cm-scroller": {
        overflow: "auto",
        fontFamily: "var(--noryth-font-mono)",
        lineHeight: "1.6",
        backgroundColor: "var(--noryth-bg-canvas)",
      },
      ".cm-content": {
        caretColor: "var(--noryth-accent)",
      },
      ".cm-gutters": {
        backgroundColor: "var(--noryth-bg-canvas)",
        color: "var(--noryth-text-muted)",
        borderRight: "1px solid var(--noryth-border-subtle)",
      },
      ".cm-activeLineGutter": {
        backgroundColor: "var(--noryth-bg-elevated)",
        color: "var(--noryth-text-primary)",
      },
      ".cm-activeLine": {
        backgroundColor: isDark ? "rgba(255, 255, 255, 0.035)" : "rgba(15, 23, 42, 0.035)",
      },
      "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection": {
        backgroundColor: "var(--noryth-accent-muted)",
      },
      ".cm-cursor, .cm-dropCursor": {
        borderLeftColor: "var(--noryth-accent)",
      },
      ".cm-panels": {
        backgroundColor: "var(--noryth-bg-elevated)",
        color: "var(--noryth-text-primary)",
        borderTop: "1px solid var(--noryth-border-subtle)",
        borderBottom: "1px solid var(--noryth-border-subtle)",
        backdropFilter: "blur(20px)",
      },
      ".cm-search": {
        padding: "8px 12px",
        fontFamily: "var(--noryth-font-sans)",
        fontSize: "12px",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "6px",
      },
      ".cm-textfield": {
        backgroundColor: "var(--noryth-bg-canvas)",
        color: "var(--noryth-text-primary)",
        border: "1px solid var(--noryth-border-strong)",
        borderRadius: "6px",
        padding: "3px 8px",
        fontSize: "12px",
        outline: "none",
      },
      ".cm-textfield:focus": {
        borderColor: "var(--noryth-accent)",
      },
      ".cm-button": {
        backgroundImage: "none",
        backgroundColor: "var(--noryth-bg-surface)",
        color: "var(--noryth-text-primary)",
        border: "1px solid var(--noryth-border-strong)",
        borderRadius: "6px",
        padding: "3px 8px",
        fontSize: "11px",
        cursor: "pointer",
      },
      ".cm-button:hover": {
        backgroundColor: "var(--noryth-bg-hover)",
        borderColor: "var(--noryth-accent)",
      },
      ".cm-searchMatch": {
        backgroundColor: "var(--noryth-accent-muted)",
        outline: "1px solid var(--noryth-accent)",
        borderRadius: "2px",
      },
      ".cm-searchMatch-selected": {
        backgroundColor: "var(--noryth-accent)",
        color: "var(--noryth-accent-foreground)",
      },
      ".cm-tooltip": {
        backgroundColor: "var(--noryth-bg-elevated)",
        color: "var(--noryth-text-primary)",
        border: "1px solid var(--noryth-border-strong)",
        borderRadius: "8px",
        boxShadow: "0 8px 24px rgba(0, 0, 0, 0.28)",
        overflow: "hidden",
      },
      ".cm-tooltip.cm-tooltip-autocomplete > ul": {
        fontFamily: "var(--noryth-font-mono)",
        fontSize: "12px",
        maxHeight: "220px",
      },
      ".cm-tooltip.cm-tooltip-autocomplete > ul > li": {
        padding: "4px 8px",
        display: "flex",
        alignItems: "center",
        gap: "6px",
      },
      ".cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]": {
        backgroundColor: "var(--noryth-accent-muted)",
        color: "var(--noryth-text-primary)",
      },
      ".cm-completionDetail": {
        color: "var(--noryth-text-muted)",
        fontSize: "11px",
        marginLeft: "auto",
      },
      ".cm-completionMatchedText": {
        color: "var(--noryth-accent)",
        textDecoration: "none",
        fontWeight: "600",
      },
    },
    { dark: isDark },
  );

  if (isDark) {
    return [syntaxHighlighting(oneDarkHighlightStyle, { fallback: true }), base];
  }
  return [syntaxHighlighting(defaultHighlightStyle, { fallback: true }), base];
}

export function languageWithCompletions(language: LanguageId): Extension {
  const langExt = languageExtension(language);
  const completionExt = EditorState.languageData.of(() => [
    { autocomplete: createCompletionSource(language) },
  ]);
  return [langExt, completionExt];
}

export function CodeMirrorEditor({
  documentId,
  value,
  language,
  settings,
  jumpTarget,
  onChange,
  onCursorChange,
  onSave,
}: NorythEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);

  const languageComp = useRef(new Compartment());
  const themeComp = useRef(new Compartment());
  const wrapComp = useRef(new Compartment());
  const gutterComp = useRef(new Compartment());
  const indentComp = useRef(new Compartment());

  const callbacksRef = useRef({ onChange, onCursorChange, onSave });
  callbacksRef.current = { onChange, onCursorChange, onSave };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const saveKeymap = keymap.of([
      {
        key: "Mod-s",
        run: () => {
          callbacksRef.current.onSave?.();
          return true;
        },
      },
    ]);

    const state = EditorState.create({
      doc: value,
      extensions: [
        saveKeymap,
        history(),
        bracketMatching(),
        closeBrackets(),
        autocompletion({ activateOnTyping: true }),
        highlightSelectionMatches(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        keymap.of([
          ...closeBracketsKeymap,
          ...completionKeymap,
          ...defaultKeymap,
          ...historyKeymap,
          ...searchKeymap,
          indentWithTab,
        ]),
        languageComp.current.of(languageWithCompletions(language)),
        themeComp.current.of(themeExtension(settings.theme, settings.fontSize)),
        wrapComp.current.of(settings.wordWrap ? EditorView.lineWrapping : []),
        gutterComp.current.of(settings.lineNumbers ? lineNumbers() : []),
        indentComp.current.of([
          EditorState.tabSize.of(settings.tabSize),
          indentUnit.of(settings.insertSpaces ? " ".repeat(settings.tabSize) : "\t"),
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            callbacksRef.current.onChange(update.state.doc.toString());
          }
          if (update.selectionSet || update.docChanged) {
            const head = update.state.selection.main.head;
            const line = update.state.doc.lineAt(head);
            callbacksRef.current.onCursorChange?.({
              line: line.number,
              column: head - line.from + 1,
            });
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: host });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Re-create editor instance when switching documentId to keep undo history isolated per tab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  // Sync external document reloads without clobbering active typing.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  // Reconfigure dynamic compartments when settings or language change.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: [
        languageComp.current.reconfigure(languageWithCompletions(language)),
        themeComp.current.reconfigure(themeExtension(settings.theme, settings.fontSize)),
        wrapComp.current.reconfigure(settings.wordWrap ? EditorView.lineWrapping : []),
        gutterComp.current.reconfigure(settings.lineNumbers ? lineNumbers() : []),
        indentComp.current.reconfigure([
          EditorState.tabSize.of(settings.tabSize),
          indentUnit.of(settings.insertSpaces ? " ".repeat(settings.tabSize) : "\t"),
        ]),
      ],
    });
  }, [language, settings]);

  // Jump cursor and scroll to target line/column (e.g. from workspace search).
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !jumpTarget) return;
    const clampedLine = Math.min(Math.max(1, jumpTarget.line), view.state.doc.lines);
    const lineInfo = view.state.doc.line(clampedLine);
    const pos = Math.min(lineInfo.from + Math.max(0, jumpTarget.column - 1), lineInfo.to);
    view.dispatch({
      selection: { anchor: pos },
      effects: EditorView.scrollIntoView(pos, { y: "center" }),
    });
    view.focus();
  }, [jumpTarget]);

  return <div ref={hostRef} className="h-full w-full overflow-hidden" data-testid="noryth-editor" />;
}
