import { describe, it, expect } from "vitest";
import { languageExtension, themeExtension } from "./codemirror";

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
});
