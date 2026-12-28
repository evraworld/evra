import type { ReactNode } from "react";
import type { Metadata } from "next";
import { PageHeader, Sheet } from "@/components/ui";

export const metadata: Metadata = { title: "Privacy | EVRA" };

const link = (href: string, label: string) => (
  <a className="ev-link" href={href} target="_blank" rel="noreferrer">
    {label}
  </a>
);

// Written from what the code keeps, shows and sends. When one of those changes, this changes with it.
const PARTS: [string, ReactNode[]][] = [
  [
    "What we keep",
    [
      "Your name, email and country, and whether you're a creator or a brand.",
      "What you add: your profile, picture and social numbers, offers, deal terms, links to your work, posts, comments and ratings. If you add a manager, their email too.",
      "A copy of each email we send you, except sign-in codes.",
      "The public address of your Stellar account, the public half of each passkey, and what you call each device.",
      "Which kits and briefs you open. Their owners see how many people did, and a brand may see your name.",
      "If we invite you to EVRA, a kit we prepared from your email and public profile. Only you and our staff can see it. If you don't claim it within 90 days, we wipe all of it but your social handle.",
    ],
  ],
  [
    "Signing in",
    [
      "There are no passwords. We never get your fingerprint, your face or your private keys.",
      "We note which browser you use and, when you ask for a code, a scrambled form of your IP address, so nobody can ask for too many.",
      "Cookies keep you signed in for 30 days, and remember your language and text size. Your browser also remembers which passkey goes with your account.",
    ],
  ],
  [
    "Who can see it",
    [
      "Anyone can open a creator's kit: name, picture, city, social numbers, prices and work. You can turn that off on your Me page.",
      "Everyone with an account can see a brand's profile, and creators can see its open briefs.",
      "Only the two sides of a deal, and EVRA's staff, can open it. If our support looks at your account, your Me page shows when and why.",
      "If you add a manager, they get the kinds of requests you choose and can answer them for you. In a collective, members see your posts with your name. If its member list is open, everyone with an account can see you're in it.",
      "Stellar's test network is public. Anyone can see your account's address, each deal's amount and dates, and how it ended. Your name isn't there, but the other side of a deal knows which address is yours.",
    ],
  ],
  [
    "Who helps us run it",
    [
      "Vercel runs the app and Neon keeps its database, both in the United States. Like any web host, Vercel sees your IP address.",
      "Resend sends our emails.",
      ...(process.env.ANTHROPIC_API_KEY ? ["Anthropic runs the AI model behind Evra, our assistant, and gets the text Evra works on."] : []),
      ...(process.env.APIFY_TOKEN ? ["Apify looks up the public Instagram profile you enter."] : []),
      "When you sign, your device talks to Stellar's test network directly, so it sees your IP address too.",
      "We don't sell your details, show ads or use outside trackers.",
    ],
  ],
  [
    "Your choices",
    [
      "You can change your profile in the app at any time.",
      <>We keep the rest until you ask us to delete it. To do that, or to get a copy, send a direct message to {link("https://x.com/evraworld", "@evraworld on X")}.</>,
      "Nobody can delete what's on Stellar's test network, us included.",
      "EVRA is for people aged 18 or over.",
    ],
  ],
];

// In English only, so it stays left to right, and is read out as English, in every language of the app.
export default function PrivacyPage() {
  return (
    <main className="ev-page ev-page--narrow" lang="en" dir="ltr">
      <PageHeader display title="Privacy" lead="This is a test version of EVRA. The money isn't real, but your details are. This is what happens to them." />
      <div className="ev-stack" style={{ ["--gap" as string]: "20px" }}>
        {PARTS.map(([title, lines]) => (
          <Sheet key={title}>
            <div className="ev-stack" style={{ ["--gap" as string]: "12px" }}>
              <h2 className="ev-h2">{title}</h2>
              <ul className="ev-stack" style={{ ["--gap" as string]: "10px", paddingInlineStart: 20 }}>
                {lines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          </Sheet>
        ))}
        <p className="ev-muted ev-small">Last updated 28 December 2026. The waitlist on evra.world has {link("https://evra.world/privacy", "its own privacy page")}.</p>
      </div>
    </main>
  );
}
