import { describe, it, expect } from "vitest";
import { SUPPORTED_LANGUAGES, resolveTargetLanguage } from "../src/languages";
import { resolveUiLanguage, t } from "../src/translations";

const REQUIRED_UI_KEYS = [
  "settings_title",
  "target_language",
  "target_language_auto",
  "tab_general",
  "tab_layout",
  "tab_info",
  "badge_type",
  "official",
  "community",
  "none",
  "support_title",
  "support_subtitle",
  "translation_guide_en",
  "update_plugin",
  "updating",
  "update_success",
  "update_error",
  "update_to",
  "already_up_to_date",
  "restart_to_apply",
  "generic_disclaimer",
  "version",
];

describe("translations", () => {
  it("provides full UI and badge status translations for all 30 supported languages", () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      for (const key of REQUIRED_UI_KEYS) {
        const value = t(key, lang.code);
        expect(value, `Missing key "${key}" for "${lang.code}"`).toBeTruthy();
        expect(value).not.toBe(key);
      }
      expect(t("generic_disclaimer", lang.code)).toContain("Yataktyni");
    }
    expect(t("credits_disclaimer", "uk")).toContain("Yataktyni");
    expect(t("credits_disclaimer", "en")).toContain("Yataktyni");

    expect(t("official", "pl")).toBe("Oficjalna");
    expect(t("community", "pl")).toBe("Społeczność");
    expect(t("none", "pl")).toBe("Brak");
    expect(t("official", "uk")).toBe("Офіційна");
    expect(t("official", "ja")).toBe("公式");
    expect(t("official", "ru")).toBe("Официальный");
    expect(t("none", "ru")).toBe("Отсутствует");
  });

  it("resolveUiLanguage follows explicit selection and auto-detects from Steam UI", () => {
    expect(resolveUiLanguage("pl", resolveTargetLanguage("pl"), "uk-UA")).toBe("pl");
    expect(resolveUiLanguage("de", resolveTargetLanguage("de"), "uk-UA")).toBe("de");
    expect(resolveUiLanguage("ru", resolveTargetLanguage("ru"), "uk-UA")).toBe("ru");
    expect(t("tab_general", "ru")).toBe("Общие");
    expect(resolveUiLanguage("auto", resolveTargetLanguage("auto", "uk-UA"), "uk-UA")).toBe("uk");
    expect(resolveUiLanguage("auto", resolveTargetLanguage("auto", "pl-PL"), "pl-PL")).toBe("pl");
    expect(resolveUiLanguage("auto", resolveTargetLanguage("auto", "es-CO"), "es-CO")).toBe("es-419");
    expect(resolveUiLanguage("auto", resolveTargetLanguage("auto", "en-US"), "en-US")).toBe("en");
    expect(resolveUiLanguage("auto", resolveTargetLanguage("auto", "ru-RU"), "ru-RU")).toBe("ru");
  });

  it("defines every translation key across all 30 languages with no em-dashes", async () => {
    const fs = await import("node:fs");
    const vm = await import("node:vm");
    const src = fs.readFileSync("src/translations.ts", "utf8");
    const match = src.match(/const translations[^=]*=\s*(\{[\s\S]*?\n\});/);
    expect(match).toBeTruthy();
    const dictMap = vm.runInNewContext(`(${match![1]})`) as Record<string, Record<string, string>>;
    const langs = SUPPORTED_LANGUAGES.map((l) => l.code);
    const enKeys = Object.keys(dictMap.en);
    expect(Object.keys(dictMap).length).toBe(langs.length);
    for (const code of langs) {
      expect(dictMap[code], `Missing dict for ${code}`).toBeTruthy();
      for (const key of enKeys) {
        const val = dictMap[code][key];
        expect(typeof val === "string" && val.trim().length > 0, `Missing "${key}" in "${code}"`).toBe(true);
        expect(val.includes("—"), `Em-dash in "${code}.${key}"`).toBe(false);
      }
    }
  });

  it("provides complete natural Russian translations with no English fallback strings", async () => {
    const fs = await import("node:fs");
    const vm = await import("node:vm");
    const src = fs.readFileSync("src/translations.ts", "utf8");
    const match = src.match(/const translations[^=]*=\s*(\{[\s\S]*?\n\});/);
    expect(match).toBeTruthy();
    const dictMap = vm.runInNewContext(`(${match![1]})`) as Record<string, Record<string, string>>;
    const enKeys = Object.keys(dictMap.en);
    // Brand names stay in Latin script on purpose.
    const latinBrandKeys = new Set(["kuli_website", "lbk_website"]);
    for (const key of enKeys) {
      const ruValue = dictMap.ru[key];
      expect(typeof ruValue === "string" && ruValue.trim().length > 0, `Missing ru.${key}`).toBe(true);
      if (!latinBrandKeys.has(key)) {
        expect(ruValue, `ru.${key} falls back to the English string`).not.toBe(dictMap.en[key]);
      }
    }
  });
});
