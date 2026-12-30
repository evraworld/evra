"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { startRegistration } from "@simplewebauthn/browser";
import { signingError } from "@/lib/auth/passkey-error";
import { AvatarPicker } from "@/components/app/AvatarPicker";
import { Avatar } from "@/components/ui";
import { ActionButton, useJson } from "@/components/ui/client";
import { BAD_SOCIAL_HANDLE, socialHandle } from "@/lib/social-handle";
import { setupStrings } from "@/lib/i18n/setup";
import { DELIVERABLE, PLATFORM } from "./sections";

type Profile = { displayName: string; headline: string; bio: string; city: string; niches: string[]; howIHelp: string[]; kitPublic: boolean; hiddenStats: string[] };
type Rules = { agentLevel: "manual" | "copilot" | "delegate"; minRateCents: number; counterRangePct: number; maxMonthlyDeals: number; blockedBrands: string[]; openTo: string[] };
type Options = readonly (readonly [string, string])[];

const STATS: Options = [["followers", "Followers and reach"], ["views", "Average views"], ["engagement", "Engagement"], ["audience", "Audience"], ["rates", "Rates"]];
const TYPES: Options = [["paid_collab", "Paid collabs"], ["seeding", "Product seeding"], ["event", "Events"], ["feedback_call", "Paid feedback calls"], ["licence", "Licensing my content"]];
const HELP: Options = [["content", "Content"], ["reach", "Reach"], ["events", "Events"], ["product_feedback", "Product feedback"], ["community", "Community"]];
const TOPICS: Options = ["beauty", "fashion", "food", "fitness", "tech", "travel", "gaming", "parenting", "lifestyle", "finance"].map((n) => [n, n[0].toUpperCase() + n.slice(1)] as const);
const LEVELS = [
  ["manual", "Manual", "Your agent reads every offer and flags problems. You do everything else."],
  ["copilot", "Copilot", "Your agent also drafts counters with evidence. Nothing is sent until you tap."],
  ["delegate", "Delegate", "Your agent may counter inside your range and politely decline clear mismatches. Saying yes always takes your tap."],
] as const;

function Saved({ show }: { show: boolean }) {
  return show ? (
    <span className="ev-badge ev-badge--ok" role="status">
      Saved
    </span>
  ) : null;
}

function Picks({ legend, options, value, onChange, max = 99 }: { legend: string; options: Options; value: string[]; onChange: (v: string[]) => void; max?: number }) {
  return (
    <fieldset className="ev-chips">
      <legend className="ev-label" style={{ marginBottom: 10 }}>
        {legend}
      </legend>
      {options.map(([k, label]) => (
        <label key={k} className="ev-chip">
          <input type="checkbox" checked={value.includes(k)} disabled={value.length >= max && !value.includes(k)} onChange={() => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k])} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Save({ busy, busyText = "Saving…", saved, error, children, disabled }: { busy: boolean; busyText?: string; saved?: boolean; error: string | null; children: string; disabled?: boolean }) {
  return (
    <>
      {error && (
        <p className="ev-error" role="alert">
          {error}
        </p>
      )}
      <div className="ev-row">
        <button className="ev-btn" type="submit" disabled={busy || disabled}>
          {busy ? busyText : children}
        </button>
        <Saved show={!!saved} />
      </div>
    </>
  );
}

export function PictureForm({ name, avatar }: { name: string; avatar: string | null }) {
  const router = useRouter();
  const { error, post } = useJson();
  const [value, setValue] = useState(avatar);
  const [saved, setSaved] = useState(false);
  return (
    <section className="ev-sheet ev-stack">
      <div className="ev-spread">
        <h2 className="ev-h2">Picture</h2>
        <Saved show={saved} />
      </div>
      <AvatarPicker
        name={name}
        value={value}
        labels={setupStrings("en").picture}
        onChange={async (v) => {
          const before = value;
          setValue(v);
          setSaved(false);
          if (await post("/api/me", { action: "avatar", avatar: v })) {
            setSaved(true);
            router.refresh();
          } else setValue(before);
        }}
      />
      {error && (
        <p className="ev-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

export function ProfileForm({ p }: { p: Profile }) {
  const router = useRouter();
  const { busy, error, post } = useJson();
  const [f, setF] = useState(p);
  const [saved, setSaved] = useState(false);
  const set = (x: Partial<Profile>) => (setF({ ...f, ...x }), setSaved(false));
  return (
    <form className="ev-sheet ev-stack" style={{ ["--gap" as string]: "20px" }} onSubmit={async (e) => { e.preventDefault(); if (await post("/api/me", { action: "profile", ...f })) { setSaved(true); router.refresh(); } }}>
      <div className="ev-pair">
        <label className="ev-field">
          <span className="ev-label">Name on your kit</span>
          <input className="ev-input" maxLength={80} value={f.displayName} onChange={(e) => set({ displayName: e.target.value })} />
        </label>
        <label className="ev-field">
          <span className="ev-label">City</span>
          <input className="ev-input" maxLength={60} autoComplete="address-level2" value={f.city} onChange={(e) => set({ city: e.target.value })} />
        </label>
      </div>
      <label className="ev-field">
        <span className="ev-label">Headline</span>
        <input className="ev-input" maxLength={120} value={f.headline} onChange={(e) => set({ headline: e.target.value })} />
      </label>
      <label className="ev-field">
        <span className="ev-label">Bio</span>
        <textarea className="ev-textarea" maxLength={400} value={f.bio} onChange={(e) => set({ bio: e.target.value })} />
      </label>
      <Picks legend="What you post about (up to 4)" options={TOPICS} value={f.niches} onChange={(niches) => set({ niches })} max={4} />
      <Picks legend="How you help brands" options={HELP} value={f.howIHelp} onChange={(howIHelp) => set({ howIHelp })} />
      <Picks legend="Hide from my kit" options={STATS} value={f.hiddenStats} onChange={(hiddenStats) => set({ hiddenStats })} />
      <label className="ev-toggle">
        <input type="checkbox" checked={f.kitPublic} onChange={(e) => set({ kitPublic: e.target.checked })} />
        <span className="ev-stack" style={{ ["--gap" as string]: "2px" }}>
          <span className="ev-label">Anyone with the link can see my kit</span>
          <span className="ev-hint">Turn off to keep it private while you set it up.</span>
        </span>
      </label>
      <Save busy={busy} saved={saved} error={error} disabled={f.niches.length === 0 || f.displayName.trim().length < 2}>
        Save profile
      </Save>
    </form>
  );
}

type Found = { handle: string; followers: number; displayName?: string; bio?: string; picture?: string; proof: unknown };

// Changes `account`, or adds one on any of `platforms`. Instagram is read from the public profile, and the person
// confirms it's theirs before it's saved: a mistyped username is often somebody else's real account.
export function AccountForm({ account, platforms = [] }: { account?: { platform: string; handle: string; followers: number; verified: boolean; removable: boolean }; platforms?: string[] }) {
  const router = useRouter();
  const { busy, error, setError, post } = useJson();
  const [f, setF] = useState({ platform: account?.platform ?? platforms[0], handle: account?.handle ?? "", followers: account ? String(account.followers) : "", typed: false });
  const [found, setFound] = useState<Found | null>(null);
  const [saved, setSaved] = useState(false);
  const reads = f.platform === "instagram" && !f.typed;
  const save = async (a: object) => {
    if (!(await post("/api/me", { action: "account_save", account: a }))) return;
    setFound(null);
    setSaved(true);
    router.refresh();
  };
  return (
    <form
      className={account ? "ev-stack" : "ev-sheet ev-stack"}
      onSubmit={async (e) => {
        e.preventDefault();
        setSaved(false);
        if (found) return save({ platform: "instagram", handle: found.handle, followers: found.followers, source: "public", proof: found.proof });
        const handle = socialHandle(f.handle);
        if (!handle) return setError(BAD_SOCIAL_HANDLE);
        setF({ ...f, handle });
        if (!reads) return save({ platform: f.platform, handle, followers: Number(f.followers) || 0, source: "self" });
        setFound(await post<Found>("/api/onboarding", { action: "account-stats", platform: "instagram", handle, mode: "public" }));
      }}
    >
      {!account && <h2 className="ev-h2">Add an account</h2>}
      {found ? (
        <div className="ev-stack" role="status">
          <p>Is this you?</p>
          <div className="ev-found">
            <Avatar name={found.displayName || found.handle} src={found.picture} size="lg" />
            <span style={{ minWidth: 0 }}>
              <strong className="ev-h2">{found.displayName || found.handle}</strong>
              <span className="ev-muted ev-clip" dir="ltr">
                @{found.handle}
              </span>
              <span className="ev-price">{found.followers.toLocaleString("en")} followers</span>
            </span>
          </div>
          {found.bio && (
            <p className="ev-muted" dir="auto">
              {found.bio}
            </p>
          )}
          <button type="button" className="ev-textlink" disabled={busy} onClick={() => (setFound(null), setError(null))}>
            Not me, change it
          </button>
        </div>
      ) : (
        <>
          <div className="ev-pair">
            {!account && (
              <label className="ev-field">
                <span className="ev-label">Platform</span>
                <select className="ev-select" value={f.platform} disabled={busy} onChange={(e) => (setF({ ...f, platform: e.target.value, typed: false }), setError(null))}>
                  {platforms.map((k) => (
                    <option key={k} value={k}>
                      {PLATFORM[k]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="ev-field">
              <span className="ev-label">Username</span>
              <input className="ev-input" dir="ltr" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={200} required readOnly={busy} value={f.handle} onChange={(e) => (setF({ ...f, handle: e.target.value }), setSaved(false), setError(null))} />
            </label>
            {!reads && (
              <label className="ev-field">
                <span className="ev-label">Followers</span>
                <input className="ev-input" inputMode="numeric" required readOnly={busy} value={f.followers} onChange={(e) => (setF({ ...f, followers: e.target.value.replace(/\D/g, "").slice(0, 9) }), setSaved(false))} />
              </label>
            )}
          </div>
          {reads && <p className="ev-hint">We look up your public profile and show it to you before saving. It takes about 10 seconds.</p>}
          {account?.verified && <p className="ev-hint">A new username needs its own Verified badge.</p>}
          {reads && error && (
            <button type="button" className="ev-textlink" onClick={() => (setF({ ...f, typed: true }), setError(null))}>
              Type my followers instead
            </button>
          )}
        </>
      )}
      <Save busy={busy} busyText={reads && !found ? "Looking you up…" : undefined} saved={saved} error={error} disabled={!f.handle.trim()}>
        {found ? "That's me, save" : reads ? "Find my profile" : "Save account"}
      </Save>
      {account?.removable && !found && (
        <div>
          <ActionButton url="/api/me" body={{ action: "account_remove", platform: account.platform }} confirm={`Remove ${PLATFORM[account.platform]} @${account.handle} from your kit?`} variant="danger" small>
            Remove account
          </ActionButton>
        </div>
      )}
    </form>
  );
}

export function ManagerForm() {
  const router = useRouter();
  const { busy, error, post } = useJson();
  const [email, setEmail] = useState("");
  const [copyTypes, setCopyTypes] = useState(["paid_collab"]);
  const [saved, setSaved] = useState(false);
  return (
    <form className="ev-sheet ev-stack" onSubmit={async (e) => { e.preventDefault(); setSaved(false); if (await post("/api/me", { action: "manager_add", manager: { email, copyTypes } })) { setEmail(""); setSaved(true); router.refresh(); } }}>
      <h2 className="ev-h2">Add a manager</h2>
      <label className="ev-field">
        <span className="ev-label">Their email</span>
        <input className="ev-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <span className="ev-hint">We email them an invite. They never receive your money.</span>
      </label>
      <Picks legend="Copy them on" options={TYPES} value={copyTypes} onChange={setCopyTypes} />
      <Save busy={busy} saved={saved} error={error}>
        Send invite
      </Save>
    </form>
  );
}

export function AgentForm({ p }: { p: Rules }) {
  const router = useRouter();
  const { busy, error, post } = useJson();
  const [f, setF] = useState({ ...p, minRate: String(p.minRateCents / 100), blocked: p.blockedBrands.join(", ") });
  const [saved, setSaved] = useState(false);
  return (
    <form
      className="ev-sheet ev-stack"
      style={{ ["--gap" as string]: "20px" }}
      onSubmit={async (e) => {
        e.preventDefault();
        setSaved(false);
        if (await post("/api/me", { action: "agent", agentLevel: f.agentLevel, minRateCents: Math.round(Number(f.minRate) * 100) || 0, counterRangePct: f.counterRangePct, maxMonthlyDeals: f.maxMonthlyDeals, blockedBrands: f.blocked.split(",").map((x) => x.trim()).filter(Boolean), openTo: f.openTo })) {
          setSaved(true);
          router.refresh();
        }
      }}
    >
      <fieldset style={{ border: 0, padding: 0, ["--gap" as string]: "10px" }} className="ev-stack">
        <legend className="ev-label" style={{ marginBottom: 10 }}>
          How much your agent does
        </legend>
        {LEVELS.map(([k, name, hint]) => (
          <label key={k} className="ev-choice">
            <input type="radio" name="level" checked={f.agentLevel === k} onChange={() => setF({ ...f, agentLevel: k })} />
            <span className="ev-stack" style={{ ["--gap" as string]: "2px" }}>
              <strong>{name}</strong>
              <span className="ev-muted">{hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="ev-pair">
        <label className="ev-field">
          <span className="ev-label">Minimum per Reel (USD)</span>
          <input className="ev-input" inputMode="decimal" value={f.minRate} onChange={(e) => setF({ ...f, minRate: e.target.value })} />
        </label>
        <label className="ev-field">
          <span className="ev-label">Counter up to (% above an offer)</span>
          <input className="ev-input" inputMode="numeric" value={f.counterRangePct} onChange={(e) => setF({ ...f, counterRangePct: Number(e.target.value) || 0 })} />
        </label>
        <label className="ev-field">
          <span className="ev-label">Most deals a month</span>
          <input className="ev-input" inputMode="numeric" value={f.maxMonthlyDeals} onChange={(e) => setF({ ...f, maxMonthlyDeals: Number(e.target.value) || 1 })} />
        </label>
      </div>
      <Picks legend="Requests you want" options={TYPES} value={f.openTo} onChange={(openTo) => setF({ ...f, openTo })} />
      <label className="ev-field">
        <span className="ev-label">Brands you won&apos;t work with</span>
        <span className="ev-hint">Separate with commas.</span>
        <input className="ev-input" value={f.blocked} onChange={(e) => setF({ ...f, blocked: e.target.value })} />
      </label>
      <Save busy={busy} saved={saved} error={error} disabled={f.openTo.length === 0}>
        Save rules
      </Save>
    </form>
  );
}

export function RateForm({ id, label, deliverable, priceCents }: { id?: string; label: string; deliverable: string; priceCents: number }) {
  const router = useRouter();
  const { busy, error, post } = useJson();
  const [f, setF] = useState({ label, deliverable, price: priceCents ? String(priceCents / 100) : "" });
  const [saved, setSaved] = useState(false);
  return (
    <form className="ev-stack" onSubmit={async (e) => { e.preventDefault(); setSaved(false); if (await post("/api/me", { action: "rate_save", id, label: f.label, deliverable: f.deliverable, priceCents: Math.round(Number(f.price) * 100) || 0 })) { if (!id) setF({ label: "", deliverable: "reel", price: "" }); setSaved(true); router.refresh(); } }}>
      <div className="ev-pair">
        <label className="ev-field">
          <span className="ev-label">What brands get</span>
          <input className="ev-input" placeholder="e.g. Instagram Reel" required minLength={2} maxLength={60} value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} />
        </label>
        <label className="ev-field">
          <span className="ev-label">Type</span>
          <select className="ev-select" value={f.deliverable} onChange={(e) => setF({ ...f, deliverable: e.target.value })}>
            {Object.entries(DELIVERABLE).map(([k, name]) => (
              <option key={k} value={k}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="ev-field">
          <span className="ev-label">Price (USD)</span>
          <input className="ev-input" inputMode="decimal" required value={f.price} onChange={(e) => setF({ ...f, price: e.target.value.replace(/[^0-9.]/g, "") })} />
        </label>
      </div>
      {error && <p className="ev-error" role="alert">{error}</p>}
      <div className="ev-row">
        <button className="ev-btn ev-btn--small" type="submit" disabled={busy}>
          {id ? "Save" : "Add"}
        </button>
        {id && (
          <button className="ev-btn ev-btn--danger ev-btn--small" type="button" disabled={busy} onClick={async () => { if (await post("/api/me", { action: "rate_remove", id })) router.refresh(); }}>
            Remove
          </button>
        )}
        <Saved show={saved} />
      </div>
    </form>
  );
}

export function ShowcaseForm() {
  const router = useRouter();
  const { busy, error, post } = useJson();
  const [f, setF] = useState({ kind: "collab", title: "", brandName: "", url: "" });
  return (
    <form className="ev-sheet ev-stack" onSubmit={async (e) => { e.preventDefault(); if (await post("/api/me", { action: "showcase_add", kind: f.kind, title: f.title, brandName: f.brandName || undefined, url: f.url || undefined })) { setF({ kind: "collab", title: "", brandName: "", url: "" }); router.refresh(); } }}>
      <h2 className="ev-h2">Add past work</h2>
      <div className="ev-pair">
        <label className="ev-field">
          <span className="ev-label">Kind</span>
          <select className="ev-select" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
            <option value="collab">Brand collab</option>
            <option value="press">Press</option>
          </select>
        </label>
        <label className="ev-field">
          <span className="ev-label">What it was</span>
          <input className="ev-input" required minLength={2} maxLength={100} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        </label>
        <label className="ev-field">
          <span className="ev-label">Brand or outlet</span>
          <input className="ev-input" maxLength={80} value={f.brandName} onChange={(e) => setF({ ...f, brandName: e.target.value })} />
        </label>
        <label className="ev-field">
          <span className="ev-label">Link</span>
          <input className="ev-input" type="url" placeholder="https://" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} />
        </label>
      </div>
      <p className="ev-hint">Work from outside EVRA shows as self-reported. Deals done on EVRA show as verified.</p>
      <Save busy={busy} error={error}>
        Add to my kit
      </Save>
    </form>
  );
}

export function PasskeyButton() {
  const { busy, error, setError, post } = useJson();
  const [done, setDone] = useState(false);
  return (
    <div className="ev-stack">
      <button
        type="button"
        className="ev-btn ev-btn--secondary"
        disabled={busy}
        onClick={async () => {
          setError(null);
          try {
            const options = await post("/api/auth/passkey/register-options");
            if (!options) return;
            const response = await startRegistration({ optionsJSON: options as never });
            if (await post("/api/auth/passkey/register", { response, deviceName: navigator.platform })) setDone(true);
          } catch (e) {
            setError(signingError(e));
          }
        }}
      >
        Turn on Face ID or fingerprint
      </button>
      {done && <p className="ev-notice ev-notice--ok" role="status">Face ID is on. Next time, sign in with one tap.</p>}
      {error && <p className="ev-error" role="alert">{error}</p>}
    </div>
  );
}
