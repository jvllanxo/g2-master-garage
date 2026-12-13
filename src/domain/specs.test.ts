import { describe, expect, it } from "vitest";
import { formatSpecValue, parseSpecInput, specToInput } from "./specs";

describe("parseSpecInput", () => {
  it("parses dots and German commas", () => {
    expect(parseSpecInput("number", "58.8")).toEqual({
      ok: true,
      value: { num_value: 58.8, text_value: null },
    });
    expect(parseSpecInput("number", "58,8")).toEqual({
      ok: true,
      value: { num_value: 58.8, text_value: null },
    });
    expect(parseSpecInput("number", " -3 ")).toEqual({
      ok: true,
      value: { num_value: -3, text_value: null },
    });
  });

  it("treats empty input as unknown (NULL), never as 0", () => {
    expect(parseSpecInput("number", "")).toEqual({
      ok: true,
      value: { num_value: null, text_value: null },
    });
    expect(parseSpecInput("text", "   ")).toEqual({
      ok: true,
      value: { num_value: null, text_value: null },
    });
  });

  it("rejects malformed numbers", () => {
    for (const bad of ["abc", "1.000,5", "1,2,3", "12V", "1e5", "Infinity"]) {
      expect(parseSpecInput("number", bad)).toEqual({ ok: false, error: "not_a_number" });
    }
  });

  it("parses booleans in German and English", () => {
    expect(parseSpecInput("bool", "Ja")).toEqual({
      ok: true,
      value: { num_value: 1, text_value: null },
    });
    expect(parseSpecInput("bool", "no")).toEqual({
      ok: true,
      value: { num_value: 0, text_value: null },
    });
    expect(parseSpecInput("bool", "vielleicht")).toEqual({ ok: false, error: "not_a_bool" });
  });

  it("keeps text as typed, trimmed", () => {
    expect(parseSpecInput("text", "  XT60 ")).toEqual({
      ok: true,
      value: { num_value: null, text_value: "XT60" },
    });
  });
});

describe("formatSpecValue", () => {
  it("formats numbers per locale with unit", () => {
    expect(formatSpecValue("number", { num_value: 1081.6, text_value: null }, "Wh", "de")).toBe(
      "1.081,6 Wh",
    );
    expect(formatSpecValue("number", { num_value: 1081.6, text_value: null }, "Wh", "en")).toBe(
      "1,081.6 Wh",
    );
    expect(formatSpecValue("number", { num_value: 14, text_value: null }, null, "en")).toBe("14");
  });

  it("returns null for unknown values", () => {
    expect(formatSpecValue("number", { num_value: null, text_value: null }, "V", "de")).toBeNull();
    expect(formatSpecValue("text", { num_value: null, text_value: "" }, null, "de")).toBeNull();
  });

  it("formats booleans", () => {
    expect(formatSpecValue("bool", { num_value: 1, text_value: null }, null, "de")).toBe("Ja");
    expect(formatSpecValue("bool", { num_value: 0, text_value: null }, null, "en")).toBe("No");
  });
});

describe("specToInput", () => {
  it("round-trips through parseSpecInput", () => {
    const value = { num_value: 58.8, text_value: null };
    const input = specToInput("number", value, "de");
    expect(input).toBe("58,8");
    expect(parseSpecInput("number", input)).toEqual({ ok: true, value });
  });
});
