import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { officeBridge } from "./office-bridge";

export type Locale = "zh-CN" | "en";
export type LocaleMode = "system" | Locale;
export type Messages = Record<string, string>;
export type Catalog = Record<Locale, Messages>;
export type Translate = (key: string, vars?: Record<string, string | number>) => string;

const LANGUAGE_KEY = "office-language";
const LOCALES: Locale[] = ["zh-CN", "en"];

interface I18nValue {
  t: Translate;
  locale: Locale;
  mode: LocaleMode;
  setMode: (mode: LocaleMode) => void;
  ready: boolean;
}

const I18nContext = createContext<I18nValue | null>(null);

function systemLocale(): Locale {
  return navigator.language.toLowerCase().startsWith("zh") ? "zh-CN" : "en";
}

function savedMode(): LocaleMode {
  try {
    const raw = localStorage.getItem(LANGUAGE_KEY);
    return raw === "system" || raw === "zh-CN" || raw === "en" ? raw : "system";
  } catch {
    return "system";
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [mode, setMode] = useState<LocaleMode>(savedMode);
  const [system, setSystem] = useState<Locale>(systemLocale);
  const locale: Locale = mode === "system" ? system : mode;

  useEffect(() => {
    let alive = true;
    try {
      officeBridge().core.invoke<Catalog>("office_messages").then(items => {
        if (!alive) return;
        const usable = LOCALES.every(code => typeof items?.[code] === "object" && items[code] !== null);
        setCatalog(usable ? items : null);
      }).catch(() => { if (alive) setCatalog(null); });
    } catch {
      setCatalog(null);
    }
    return () => { alive = false; };
  }, []);

  // 系统语言变化时，处于「跟随系统」的窗口立刻跟着换。
  useEffect(() => {
    const update = () => setSystem(systemLocale());
    window.addEventListener("languagechange", update);
    return () => window.removeEventListener("languagechange", update);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    try { localStorage.setItem(LANGUAGE_KEY, mode); } catch { /* Mode is per-window. */ }
  }, [locale, mode]);

  const t = useCallback<Translate>((key, vars) => {
    const text = catalog?.[locale]?.[key] ?? catalog?.["zh-CN"]?.[key] ?? key;
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
      name in vars ? String(vars[name]) : whole);
  }, [catalog, locale]);

  const value = useMemo<I18nValue>(
    () => ({ t, locale, mode, setMode, ready: catalog !== null }),
    [t, locale, mode],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("I18nProvider 缺失");
  return value;
}

export function useT(): Translate {
  return useI18n().t;
}
