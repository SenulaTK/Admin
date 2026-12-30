"use client";

import { createContext, useContext, useState, useEffect, useMemo, useCallback } from "react";
import { TRANSLATIONS } from "./translations";

export const LANGUAGES = [
  { code: "en", label: "English", nativeName: "English", flag: "🇬🇧" },
  { code: "si", label: "Sinhala", nativeName: "සිංහල", flag: "🇱🇰" },
  { code: "ta", label: "Tamil", nativeName: "தமிழ்", flag: "🇱🇰" },
];

export const VALID_LANG_CODES = ["en", "si", "ta"];

/**
 * Detects the browser's preferred language.
 * Checks navigator.languages and navigator.language.
 * Returns 'si' for Sinhala, 'ta' for Tamil, else 'en'.
 */
export function detectBrowserLanguage() {
  if (typeof window === "undefined" || !window.navigator) return "en";
  try {
    const langs = window.navigator.languages && window.navigator.languages.length > 0
      ? window.navigator.languages
      : [window.navigator.language || "en"];

    for (const rawLang of langs) {
      if (!rawLang) continue;
      const clean = String(rawLang).toLowerCase().trim();
      if (clean.startsWith("si")) return "si";
      if (clean.startsWith("ta")) return "ta";
      if (clean.startsWith("en")) return "en";
    }
  } catch (err) {
    // Graceful fallback
  }
  return "en";
}

/**
 * Resolves initial language:
 * 1. Saved preference in localStorage
 * 2. Else browser's preferred language
 * 3. Else fallback to 'en'
 */
export function getInitialLanguage() {
  if (typeof window === "undefined") return "en";
  try {
    const saved = localStorage.getItem("preferred_language");
    if (saved && VALID_LANG_CODES.includes(saved)) {
      return saved;
    }
  } catch (err) {
    // localStorage might be unavailable in private browsing
  }
  return detectBrowserLanguage();
}

const LanguageContext = createContext({
  lang: "en",
  setLanguage: () => {},
  t: (path, fallback = "") => fallback,
  languages: LANGUAGES,
});

function lookupPath(root, parts) {
  let curr = root;
  for (const p of parts) {
    if (!curr || typeof curr !== "object") return undefined;
    curr = curr[p];
  }
  return typeof curr === "string" ? curr : undefined;
}

export function LanguageProvider({ children, forcedLang = null, extraNamespaces = null }) {
  const validForced = forcedLang && VALID_LANG_CODES.includes(forcedLang) ? forcedLang : null;
  const [lang, setLang] = useState(validForced || "en");
  const [isHydrated, setIsHydrated] = useState(Boolean(validForced));

  useEffect(() => {
    if (validForced) {
      setLang(validForced);
      setIsHydrated(true);
      if (typeof document !== "undefined") {
        document.documentElement.lang = validForced;
      }
      return;
    }
    const initial = getInitialLanguage();
    setLang(initial);
    setIsHydrated(true);
    if (typeof document !== "undefined") {
      document.documentElement.lang = initial;
    }
  }, [validForced]);

  const setLanguage = useCallback((newLang) => {
    if (!VALID_LANG_CODES.includes(newLang)) return;
    setLang(newLang);
    try {
      localStorage.setItem("preferred_language", newLang);
    } catch (err) {
      // ignore
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = newLang;
    }
  }, []);

  const t = useCallback(
    (path, fallback = "") => {
      if (!path) return fallback;
      const parts = path.split(".");

      // Look up in extra route-scoped namespaces (e.g. /admin) then public translations
      if (extraNamespaces) {
        const extraHit = lookupPath(extraNamespaces[lang], parts);
        if (extraHit !== undefined) return extraHit;
      }

      const publicHit = lookupPath(TRANSLATIONS[lang], parts);
      if (publicHit !== undefined) return publicHit;

      // Fallback to English (extra namespaces first, then public)
      if (extraNamespaces) {
        const extraEn = lookupPath(extraNamespaces.en, parts);
        if (extraEn !== undefined) return extraEn;
      }

      const publicEn = lookupPath(TRANSLATIONS.en, parts);
      if (publicEn !== undefined) return publicEn;

      return fallback || path;
    },
    [lang, extraNamespaces]
  );

  const value = useMemo(
    () => ({
      lang,
      setLanguage,
      t,
      languages: LANGUAGES,
      isHydrated,
    }),
    [lang, setLanguage, t, isHydrated]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
