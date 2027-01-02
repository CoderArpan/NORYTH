import { describe, it, expect } from "vitest";
import { EditorState } from "@codemirror/state";
import { CompletionContext } from "@codemirror/autocomplete";
import type { LanguageId } from "@noryth/shared-types";
import { languageExtension, languageWithCompletions, themeExtension } from "./codemirror";
import { createCompletionSource, LANGUAGE_COMPLETIONS } from "./completions";

describe("editor-ui CodeMirror configuration", () => {
  it("resolves language extensions without throwing", () => {
    expect(languageExtension("rust")).toBeDefined();
    expect(languageExtension("typescript")).toBeDefined();
    expect(languageExtension("go")).toBeDefined();
    expect(languageExtension("cpp")).toBeDefined();
    expect(languageExtension("sql")).toBeDefined();
    expect(languageExtension("shell")).toBeDefined();
    expect(languageExtension("toml")).toBeDefined();
    expect(languageExtension("dockerfile")).toBeDefined();
    expect(languageExtension("plaintext")).toEqual([]);
  });

  it("builds dark and light theme extensions", () => {
    expect(themeExtension("dark", 14)).toBeDefined();
    expect(themeExtension("light", 14)).toBeDefined();
  });

  it("provides completion sources for all 43 languages", async () => {
    const languages = Object.keys(LANGUAGE_COMPLETIONS) as LanguageId[];
    expect(languages).toHaveLength(43);

    for (const lang of languages) {
      expect(languageWithCompletions(lang)).toBeDefined();
    }

    const pyState = EditorState.create({ doc: "my_custom_var = 1\nd" });
    const pyResult = await createCompletionSource("python")(
      new CompletionContext(pyState, pyState.doc.length, true),
    );
    expect(pyResult?.options.some((o) => o.label === "def")).toBe(true);

    const rsState = EditorState.create({ doc: "let local_token = 42;\nloc" });
    const rsResult = await createCompletionSource("rust")(
      new CompletionContext(rsState, rsState.doc.length, true),
    );
    expect(rsResult?.options.some((o) => o.label === "local_token")).toBe(true);
  });
});
