import { describe, it, expect } from "vitest";
import { Button, Kbd } from "./components";

describe("design-system primitives", () => {
  it("exports Button and Kbd components", () => {
    expect(typeof Button).toBe("function");
    expect(typeof Kbd).toBe("function");
  });
});
