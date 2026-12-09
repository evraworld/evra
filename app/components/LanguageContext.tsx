"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { STRINGS, type Dict, type Lang } from "../i18n";

const Ctx = createContext<{
  lang: Lang;
  ar: boolean;
  t: Dict;
  toggle: () => void;
}>({ lang: "en", ar: false, t: STRINGS.en, toggle: () => {} });

const subscribe = () => () => {};
const getSnapshot = (): Lang =>
  localStorage.getItem("evra-lang") === "ar" ? "ar" : "en";
const getServerSnapshot = (): Lang => "en";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const stored = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [override, setOverride] = useState<Lang | null>(null);
  const lang = override ?? stored;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.dataset.lang = lang;
    localStorage.setItem("evra-lang", lang);
  }, [lang]);

  const toggle = () => setOverride(lang === "en" ? "ar" : "en");

  return (
    <Ctx.Provider
      value={{ lang, ar: lang === "ar", t: STRINGS[lang], toggle }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useLang = () => useContext(Ctx);
