"use client";

import LegalDoc from "../components/LegalDoc";
import { useLang } from "../components/LanguageContext";

export default function PrivacyPage() {
  const { t } = useLang();
  const d = t.privacy;
  return (
    <LegalDoc
      kicker={d.kicker}
      title={d.title}
      updated={d.updated}
      sections={d.sections}
    />
  );
}
