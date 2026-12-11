import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import rawCatalog from "../../i18n/messages.toml?raw";
import { officeBridge } from "./office-bridge";

export type Locale = "zh-CN" | "en";
export type LocaleMode = "system" | Locale;
export type Messages = Record<string, string>;
export type Catalog = Record<Locale, Messages>;
export type Translate = (key: string, vars?: Record<string, string | number>) => string;

const LANGUAGE_KEY = "office-language";
const LOCALES: Locale[] = ["zh-CN", "en"];

/** 只解析本项目用到的 TOML 子集：`[section]` 与小写键的字符串值。 */
function parseCatalog(source: string): Catalog | null {
  const catalog: Record<string, Messages> = {};
  let section: string | null = null;
  for (const raw of source.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("[") && line.endsWith("]")) {
      section = line.slice(1, -1).trim();
      catalog[section] = {};
      continue;
    }
    const split = line.indexOf("=");
    if (section === null || split < 0) continue;
    const key = line.slice(0, split).trim();
    const value = line.slice(split + 1).trim();
    if (!key || !value.startsWith("\"") || !value.endsWith("\"") || value.length < 2) continue;
    catalog[section][key] = value.slice(1, -1).replace(/\\(["\\])/g, "$1");
  }
  return LOCALES.every(code => catalog[code]) ? catalog as Catalog : null;
}

/**
 * 随包内置一份文案：首帧就能显示正确语言，不必等 IPC；
 * 也让浏览器预览可用。运行时若 IPC 返回有效清单，则以它为准。
 */
const BUILT_IN = parseCatalog(rawCatalog);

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
  const [catalog, setCatalog] = useState<Catalog | null>(BUILT_IN);
  const [mode, setMode] = useState<LocaleMode>(savedMode);
  const [system, setSystem] = useState<Locale>(systemLocale);
  const locale: Locale = mode === "system" ? system : mode;

  useEffect(() => {
    let alive = true;
    try {
      officeBridge().core.invoke<Catalog>("office_messages").then(items => {
        if (!alive) return;
        // IPC 清单优先；格式不对时保留内置文案，界面不至于退回显示原始键名。
        if (LOCALES.every(code => typeof items?.[code] === "object" && items[code] !== null)) setCatalog(items);
      }).catch(() => { /* 保留内置文案。 */ });
    } catch {
      /* 浏览器预览或无壳环境：保留内置文案。 */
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
