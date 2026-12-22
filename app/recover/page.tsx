import "@/components/ui/app.css";
import type { Metadata } from "next";
import { appFontClasses } from "@/lib/fonts";
import { PageHeader } from "@/components/ui";
import { Recover } from "./Recover";

export const metadata: Metadata = { title: "Act on a deal without EVRA | EVRA", robots: { index: false } };
// Built once as a plain file. It asks EVRA's server and database for nothing, so it works when they are down.
export const dynamic = "force-static";

export default function RecoverPage() {
  return (
    <div className={`evra-app ${appFontClasses}`}>
      <main className="ev-page ev-page--narrow">
        <PageHeader title="Act on a deal without EVRA" lead="Your deals live in a contract on Stellar testnet, not on EVRA's servers. This page talks to the contract directly from your device, so it works even when the rest of EVRA is down." />
        <Recover />
      </main>
    </div>
  );
}
