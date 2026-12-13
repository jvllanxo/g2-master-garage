import type { SpecValueType } from "../db/types";

export type Locale = "de" | "en";

export interface SpecValue {
  num_value: number | null;
  text_value: string | null;
}

export type ParseResult =
  { ok: true; value: SpecValue } | { ok: false; error: "not_a_number" | "not_a_bool" };

/**
 * Formats a stored spec for display. Unknown values return null so the UI can
 * show an explicit "unknown" instead of a misleading 0 or empty string.
 */
export function formatSpecValue(
  type: SpecValueType,
  value: SpecValue,
  unit: string | null,
  locale: Locale,
): string | null {
  if (type === "text") {
    const text = value.text_value?.trim() ?? "";
    return text === "" ? null : text;
  }
  if (value.num_value === null) return null;
  if (type === "bool") {
    const yes = value.num_value !== 0;
    if (locale === "de") return yes ? "Ja" : "Nein";
    return yes ? "Yes" : "No";
  }
  const formatted = new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-GB", {
    maximumFractionDigits: 3,
  }).format(value.num_value);
  return unit ? `${formatted} ${unit}` : formatted;
}

/**
 * Parses user input for a spec. Accepts German decimal commas ("58,8") and
 * dots ("58.8"). An empty input means "unknown" and is stored as NULL.
 */
export function parseSpecInput(type: SpecValueType, input: string): ParseResult {
  const raw = input.trim();
  if (raw === "") return { ok: true, value: { num_value: null, text_value: null } };

  if (type === "text") return { ok: true, value: { num_value: null, text_value: raw } };

  if (type === "bool") {
    const lower = raw.toLowerCase();
    if (["1", "ja", "yes", "true", "j", "y"].includes(lower)) {
      return { ok: true, value: { num_value: 1, text_value: null } };
    }
    if (["0", "nein", "no", "false", "n"].includes(lower)) {
      return { ok: true, value: { num_value: 0, text_value: null } };
    }
    return { ok: false, error: "not_a_bool" };
  }

  // Numbers: allow one decimal separator, either "," or ".", no thousands separators.
  if (!/^[+-]?(\d+([.,]\d+)?|[.,]\d+)$/.test(raw)) return { ok: false, error: "not_a_number" };
  const num = Number(raw.replace(",", "."));
  if (!Number.isFinite(num)) return { ok: false, error: "not_a_number" };
  return { ok: true, value: { num_value: num, text_value: null } };
}

/** Value shown in an edit field for a stored spec (inverse of parseSpecInput). */
export function specToInput(type: SpecValueType, value: SpecValue, locale: Locale): string {
  if (type === "text") return value.text_value ?? "";
  if (value.num_value === null) return "";
  if (type === "bool")
    return value.num_value !== 0
      ? locale === "de"
        ? "ja"
        : "yes"
      : locale === "de"
        ? "nein"
        : "no";
  const s = String(value.num_value);
  return locale === "de" ? s.replace(".", ",") : s;
}
