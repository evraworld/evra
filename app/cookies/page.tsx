"use client";

import LegalDoc from "../components/LegalDoc";
import { useLang } from "../components/LanguageContext";

export default function CookiesPage() {
  const { t } = useLang();
  const d = t.cookies;
  return (
    <LegalDoc
      kicker={d.kicker}
      title={d.title}
      updated={d.updated}
      sections={d.sections}
    />
  );
}
