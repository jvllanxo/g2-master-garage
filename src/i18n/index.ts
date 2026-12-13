import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import type { BuildNodeRow } from "../db/types";
import type { Locale } from "../domain/specs";
import { de, slotNamesDe } from "./de";
import { en } from "./en";

// Flat keys like "details.title" (keySeparator: false), so the dot is part of the key.
void i18n.use(initReactI18next).init({
  resources: { de: { translation: de }, en: { translation: en } },
  lng: "de",
  fallbackLng: "en",
  keySeparator: false,
  interpolation: { escapeValue: false },
});

export function currentLocale(): Locale {
  return i18n.language === "en" ? "en" : "de";
}

/** Display name of a tree node in the current language. Stored names are English. */
export function nodeLabel(row: Pick<BuildNodeRow, "slot_key" | "name">, locale: Locale): string {
  if (locale === "de") return slotNamesDe[row.slot_key] ?? row.name;
  return row.name;
}

export default i18n;
