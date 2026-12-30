"use client";

import { useEffect, useRef, useState, type ComponentType, type FormEvent, type ReactNode } from "react";
import { PiCaretRight, PiStorefront, PiUsersThree, PiVideoCamera } from "react-icons/pi";
import type { Locale } from "@/lib/db/schema";
import type { StatsProof } from "@/lib/social";
import { BAD_SOCIAL_HANDLE, socialHandle } from "@/lib/social-handle";
import { AvatarPicker } from "@/components/app/AvatarPicker";
import { Evie, type EvieMood } from "@/components/app/Evie";
import { Avatar } from "@/components/ui";
import { onboardingStrings } from "@/lib/i18n/onboarding";
import { setupStrings } from "@/lib/i18n/setup";
import { workStrings } from "@/lib/i18n/work";

type Role = "creator" | "brand" | "manager";
type Step = "role" | "insta" | "look" | "topics" | "price" | "kit" | "site" | "brand" | "you";
type Platform = "instagram" | "tiktok" | "youtube";
type Country = "AE" | "IN" | "SA" | "OTHER";
type Found = { platform: Platform; handle: string; followers: number; source: "self" | "demo" | "public"; avgViews?: number; captions?: string[]; displayName?: string; bio?: string; picture?: string; proof?: StatsProof };

const STEPS: Record<Role, Step[]> = { creator: ["role", "insta", "look", "topics", "price", "kit"], brand: ["role", "site", "brand"], manager: ["role", "you"] };
const NICHES = ["beauty", "fashion", "food", "fitness", "tech", "travel", "gaming", "parenting", "lifestyle", "finance"];
const PLATFORMS = [["instagram", "Instagram"], ["tiktok", "TikTok"], ["youtube", "YouTube"]] as const;
const ROLES: [Role, ComponentType][] = [["creator", PiVideoCamera], ["brand", PiStorefront], ["manager", PiUsersThree]];
const PRICES = [25, 50, 100, 250, 500];
const PERSONAL_MAIL = /^(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|me|proton|protonmail|aol)\./;

async function call(body: unknown) {
  const res = await fetch("/api/onboarding", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "That didn't work. Try again.");
  return data;
}

// A first guess the person can change; it only saves a tap.
const guessCountry = (): Country => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone === "Asia/Dubai" ? "AE" : zone === "Asia/Kolkata" || zone === "Asia/Calcutta" ? "IN" : zone === "Asia/Riyadh" ? "SA" : "OTHER";
};

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="ev-field">
      <label className="ev-label" htmlFor={id}>
        {label}
      </label>
      {children}
      {hint && (
        <span className="ev-hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
    </div>
  );
}

export function Onboarding({ locale, email, demo, host }: { locale: Locale; email: string; demo: boolean; host: string }) {
  const t = setupStrings(locale);
  const countries = onboardingStrings(locale).countries;
  const niche = workStrings(locale).niches;
  const count = (n: number) => new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(n);

  const [role, setRole] = useState<Role | null>(null);
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [country, setCountry] = useState<Country>("OTHER");
  const [adult, setAdult] = useState(false);

  const [insta, setInsta] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [manual, setManual] = useState<Found | null>(null);
  const [avatar, setAvatar] = useState<string>("evie:lavender");
  const [handle, setHandle] = useState("");
  const [link, setLink] = useState<"idle" | "ok" | "taken" | "invalid">("idle");
  const [niches, setNiches] = useState<string[]>([]);
  const [guessed, setGuessed] = useState(false);
  const [price, setPrice] = useState("");
  const [hint, setHint] = useState<{ low: string; high: string; sample: number; illustrative: boolean } | null>(null);
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [drafting, setDrafting] = useState(false);
  const pickedNiches = useRef(false);

  const domain = email.split("@")[1] ?? "";
  const [website, setWebsite] = useState(PERSONAL_MAIL.test(domain) ? "" : domain);
  const [brand, setBrand] = useState({ name: "", description: "", category: "", read: false });

  const steps = STEPS[role ?? "creator"];
  const step = steps[i];
  const account = manual ?? found;
  const last = i === steps.length - 1;

  // The question is the first thing a keyboard or screen reader lands on after each step.
  const title = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      setCountry(guessCountry());
      return;
    }
    title.current?.focus();
    window.scrollTo(0, 0);
  }, [step]);

  // Checks the link shortly after typing stops, so nobody has to tap away to find out.
  useEffect(() => {
    if (step !== "look" || !handle) return;
    let stale = false;
    const wait = setTimeout(async () => {
      const r = await call({ action: "handle", handle }).catch(() => null);
      if (r && !stale) setLink(!r.valid ? "invalid" : r.available ? "ok" : "taken");
    }, 300);
    return () => {
      stale = true;
      clearTimeout(wait);
    };
  }, [step, handle]);

  useEffect(() => {
    if (step !== "price" || !niches[0] || !account?.followers) return;
    call({ action: "rate-hint", niche: niches[0], country, followers: account.followers })
      .then((r) => setHint(r.none ? null : r))
      .catch(() => setHint(null));
  }, [step, niches, country, account?.followers]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const go = (n: number) => {
    setError(null);
    setI(n);
  };

  const lookUp = () =>
    run(async () => {
      const s = await call({ action: "account-stats", platform: "instagram", handle: insta, mode: "public" });
      setFound({ ...s, platform: "instagram" });
    });

  // What the profile already says is filled in; anything the person typed stays.
  function takeAccount(a: Found) {
    if (!name && a.displayName) setName(a.displayName);
    if (!handle) setHandle(a.handle.toLowerCase().replace(/^@/, ""));
    if (a.picture) setAvatar(a.picture);
    if (!bio && a.bio) setBio(a.bio.slice(0, 400));
    go(i + 1);
  }

  // Runs while the person answers the next two questions, so the kit is ready when they get there.
  function draft(a: Found) {
    if (headline || drafting) return;
    setDrafting(true);
    call({ action: "kit-draft", name, handle, platform: a.platform, followers: a.followers, avgViews: a.avgViews ?? 0, captions: (a.captions ?? []).map((c) => c.slice(0, 500)) })
      .then((d) => {
        setHeadline(d.headline.slice(0, 120));
        setBio(d.bio.slice(0, 400));
        const guess = d.niches.filter((n: string) => NICHES.includes(n)).slice(0, 4);
        if (guess.length && !pickedNiches.current) {
          setNiches(guess);
          setGuessed(true);
        }
      })
      // Without a draft the person writes their own, so a failed one isn't an error to them.
      .catch(() => {})
      .finally(() => setDrafting(false));
  }

  const ready: Record<Step, boolean> = {
    role: !!role,
    insta: manual ? !!manual.handle.trim() && manual.followers > 0 : !!found || insta.trim().length > 0,
    look: name.trim().length >= 2 && link === "ok",
    topics: niches.length > 0,
    price: price !== "" && Number(price) >= 0,
    kit: adult && !drafting && headline.trim().length > 0 && bio.trim().length > 0,
    site: website.trim().length > 3,
    brand: brand.name.trim().length >= 2 && name.trim().length >= 2 && adult,
    you: name.trim().length >= 2 && adult,
  };

  function finish() {
    run(async () => {
      const base = { role, name, country, adult: true as const };
      const data =
        role === "creator"
          ? { ...base, handle, avatar, accounts: [{ platform: account!.platform, handle: account!.handle, followers: account!.followers, source: account!.source, proof: account!.proof }], niches, openTo: ["paid_collab", "seeding"], howIHelp: ["content"], minRateCents: Math.round(Number(price) * 100), headline, bio }
          : role === "brand"
            ? { ...base, brandName: brand.name, website: website || undefined, description: brand.description || undefined, category: brand.category || undefined }
            : base;
      const { next } = await call({ action: "complete", data });
      window.location.href = next;
    });
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !ready[step]) return;
    if (last) return finish();
    if (step === "insta") {
      if (account) {
        const clean = socialHandle(account.handle);
        return clean ? takeAccount({ ...account, handle: clean }) : setError(BAD_SOCIAL_HANDLE);
      }
      return lookUp();
    }
    if (step === "look") draft(account!);
    if (step === "site")
      return run(async () => {
        const p = await call({ action: "brand-profile", website });
        setBrand({ name: brand.name || p.name, description: p.description, category: p.category, read: true });
        go(i + 1);
      });
    go(i + 1);
  }

  const looking = step === "insta" && busy;
  const [say, mood]: [string, EvieMood] =
    step === "role"
      ? [t.role.say, "wink"]
      : step === "insta"
        ? looking
          ? [t.insta.sayFinding, "look"]
          : manual
            ? [t.insta.sayManual, "idle"]
            : error
              ? [t.insta.sayMissed, "wow"]
              : found
                ? [t.insta.sayFound, "happy"]
                : [t.insta.say, "idle"]
        : step === "look"
          ? [t.look.say, "wink"]
          : step === "topics"
            ? [guessed ? t.topics.sayGuessed : t.topics.say, guessed ? "happy" : "idle"]
            : step === "price"
              ? [t.price.say, "idle"]
              : step === "kit"
                ? drafting
                  ? [t.kit.sayDrafting, "look"]
                  : [t.kit.say, "happy"]
                : step === "site"
                  ? [t.site.say, busy ? "look" : "idle"]
                  : step === "brand"
                    ? [brand.read ? t.brand.sayRead : t.brand.say, brand.read ? "happy" : "idle"]
                    : [t.you.say, "wink"];

  const heading = { role: t.role, insta: t.insta, look: t.look, topics: t.topics, price: t.price, kit: t.kit, site: t.site, brand: t.brand, you: t.you }[step].title;
  const action = busy
    ? { insta: t.insta.finding, site: t.site.reading, kit: t.kit.publishing }[step as "insta"] ?? t.next
    : step === "insta"
      ? found && !manual
        ? t.insta.thatsMe
        : manual
          ? t.next
          : t.insta.find
      : step === "site"
        ? t.site.read
        : last
          ? role === "creator"
            ? t.kit.publish
            : t.brand.finish
          : t.next;

  const adultBox = (
    <label className="ev-toggle">
      <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
      <span className="ev-label">{t.kit.adult}</span>
    </label>
  );
  const nameField = (label: string) => (
    <Field id="name" label={label}>
      <input id="name" className="ev-input" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
    </Field>
  );
  const countryField = (
    <Field id="country" label={t.topics.country}>
      <select id="country" className="ev-select" value={country} onChange={(e) => setCountry(e.target.value as Country)}>
        {(["AE", "IN", "SA", "OTHER"] as const).map((k) => (
          <option key={k} value={k}>
            {countries[k]}
          </option>
        ))}
      </select>
    </Field>
  );

  return (
    <div className="ev-setup">
      <div className="ev-stage">
        <Evie mood={mood} />
        <p className="ev-say" key={say} aria-live="polite">
          {say}
        </p>
      </div>
      <form className="ev-ask" onSubmit={submit} noValidate>
        <div className="ev-progress" role="img" aria-label={t.progress(i + 1, steps.length)}>
          {steps.map((s, n) => (
            <i key={s} data-on={n <= i} />
          ))}
        </div>
        <div className="ev-ask-body">
          <h1 className="ev-title" ref={title} tabIndex={-1}>
            {heading}
          </h1>

          {step === "role" && (
            <div className="ev-stack" style={{ ["--gap" as string]: "12px" }}>
              {ROLES.map(([r, Icon]) => (
                <button key={r} type="button" className="ev-pick" onClick={() => (setRole(r), go(1))}>
                  <Icon aria-hidden />
                  <span>
                    <strong style={{ display: "block" }}>{t.role[r]}</strong>
                    <span className="ev-muted ev-small">{t.role[`${r}Hint`]}</span>
                  </span>
                  <PiCaretRight className="ev-go" aria-hidden />
                </button>
              ))}
            </div>
          )}

          {step === "insta" &&
            (manual ? (
              <>
                <div className="ev-pair">
                  <Field id="platform" label={t.insta.platform}>
                    <select id="platform" className="ev-select" value={manual.platform} onChange={(e) => setManual({ ...manual, platform: e.target.value as Platform, source: "self" })}>
                      {PLATFORMS.map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field id="count" label={t.insta.count}>
                    <input id="count" className="ev-input" inputMode="numeric" value={manual.followers || ""} onChange={(e) => setManual({ ...manual, followers: Math.min(500_000_000, Number(e.target.value.replace(/\D/g, ""))), source: "self" })} />
                  </Field>
                </div>
                <Field id="username" label={t.insta.username}>
                  <input id="username" dir="ltr" className="ev-input" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={200} value={manual.handle} onChange={(e) => setManual({ ...manual, handle: e.target.value })} />
                </Field>
                {demo && (
                  <div className="ev-row">
                    <button type="button" className="ev-btn ev-btn--soft ev-btn--small" disabled={busy || !manual.handle} onClick={() => run(async () => { const s = await call({ action: "account-stats", platform: manual.platform, handle: manual.handle, mode: "demo" }); setManual({ ...manual, followers: s.followers, avgViews: s.avgViews, source: "demo" }); })}>
                      {t.insta.demo}
                    </button>
                    {manual.source === "demo" && <span className="ev-badge ev-badge--warn">{t.insta.demoTag}</span>}
                  </div>
                )}
                <button type="button" className="ev-textlink" onClick={() => (setManual(null), setError(null))}>
                  {t.insta.auto}
                </button>
              </>
            ) : found ? (
              <>
                <div className="ev-found">
                  <Avatar name={found.displayName || found.handle} src={found.picture} size="lg" />
                  <span style={{ minWidth: 0 }}>
                    <strong className="ev-h2">{found.displayName || found.handle}</strong>
                    <span className="ev-muted ev-clip" dir="ltr">
                      @{found.handle}
                    </span>
                    <span className="ev-price">{t.insta.followers(count(found.followers))}</span>
                  </span>
                </div>
                {found.bio && (
                  <p className="ev-muted" dir="auto">
                    {found.bio}
                  </p>
                )}
                <button type="button" className="ev-textlink" onClick={() => (setFound(null), setName(""), setHandle(""), setHeadline(""), setBio(""), setAvatar("evie:lavender"))}>
                  {t.insta.notMe}
                </button>
              </>
            ) : (
              <>
                <div className="ev-field">
                  <label className="ev-sr" htmlFor="insta">
                    {t.insta.label}
                  </label>
                  <div className="ev-prefix ev-prefix--big" dir="ltr">
                    <span aria-hidden>@</span>
                    <input id="insta" className="ev-input" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={200} readOnly={busy} value={insta} onChange={(e) => (setInsta(e.target.value.replace(/^@/, "")), setError(null))} />
                  </div>
                </div>
                {busy && <div className="ev-wait" />}
                {!busy && (
                  <button type="button" className="ev-textlink" onClick={() => (setError(null), setManual({ platform: "instagram", handle: insta, followers: 0, source: "self" }))}>
                    {t.insta.manual}
                  </button>
                )}
              </>
            ))}

          {step === "look" && (
            <>
              <AvatarPicker name={name} value={avatar} onChange={setAvatar} instagram={manual ? undefined : found?.picture} labels={t.picture} />
              {nameField(t.look.name)}
              <div className="ev-field">
                <label className="ev-label" htmlFor="handle">
                  {t.look.link}
                </label>
                <div className="ev-prefix" dir="ltr">
                  <span>{host}/@</span>
                  <input id="handle" className="ev-input" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={30} value={handle} aria-describedby="handle-state" aria-invalid={link === "taken" || link === "invalid" || undefined} onChange={(e) => (setHandle(e.target.value.trim().toLowerCase().replace(/^@/, "")), setLink("idle"))} />
                </div>
                <span id="handle-state" className={link === "taken" || link === "invalid" ? "ev-error" : "ev-hint"} aria-live="polite">
                  {link === "ok" ? t.look.free : link === "taken" ? t.look.taken : link === "invalid" ? t.look.invalid : handle ? t.look.checking : t.look.linkHint}
                </span>
              </div>
            </>
          )}

          {step === "topics" && (
            <>
              <div className="ev-chips" role="group" aria-label={heading}>
                {NICHES.map((n) => (
                  <label className="ev-chip" key={n}>
                    <input
                      type="checkbox"
                      checked={niches.includes(n)}
                      disabled={niches.length >= 4 && !niches.includes(n)}
                      onChange={() => {
                        pickedNiches.current = true;
                        setNiches(niches.includes(n) ? niches.filter((x) => x !== n) : [...niches, n]);
                      }}
                    />
                    <span>{niche[n] ?? n}</span>
                  </label>
                ))}
              </div>
              {countryField}
            </>
          )}

          {step === "price" && (
            <>
              <div className="ev-field">
                <label className="ev-sr" htmlFor="price">
                  {t.price.label}
                </label>
                <div className="ev-prefix ev-prefix--big" dir="ltr">
                  <span aria-hidden>$</span>
                  <input id="price" className="ev-input" inputMode="decimal" value={price} aria-describedby={hint ? "range" : undefined} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, "").slice(0, 7))} />
                </div>
              </div>
              <div className="ev-row" dir="ltr" style={{ ["--gap" as string]: "8px" }}>
                {PRICES.map((p) => (
                  <button key={p} type="button" className="ev-btn ev-btn--secondary ev-btn--small" aria-pressed={Number(price) === p} onClick={() => setPrice(String(p))}>
                    ${p}
                  </button>
                ))}
              </div>
              {hint && (
                <p id="range" className="ev-muted" aria-live="polite">
                  {t.price.range(hint.low, hint.high, hint.sample)} {hint.illustrative && t.price.sample}
                </p>
              )}
            </>
          )}

          {step === "kit" && (
            <>
              <div className="ev-found">
                <Avatar name={name} src={avatar} size="lg" />
                <span style={{ minWidth: 0 }}>
                  <strong className="ev-h2">{name}</strong>
                  <span className="ev-muted ev-clip" dir="ltr">
                    {host}/@{handle}
                  </span>
                  <span className="ev-price">{t.insta.followers(count(account!.followers))}</span>
                </span>
              </div>
              {drafting ? (
                <div className="ev-wait" />
              ) : (
                <>
                  <Field id="headline" label={t.kit.headline}>
                    <input id="headline" className="ev-input" maxLength={120} placeholder={t.kit.headlineHint} value={headline} onChange={(e) => setHeadline(e.target.value)} />
                  </Field>
                  <Field id="bio" label={t.kit.bio}>
                    <textarea id="bio" className="ev-textarea" maxLength={400} value={bio} onChange={(e) => setBio(e.target.value)} />
                  </Field>
                </>
              )}
              {adultBox}
              <p className="ev-hint">{t.kit.later}</p>
            </>
          )}

          {step === "site" && (
            <>
              <Field id="website" label={t.site.label}>
                <input id="website" dir="ltr" className="ev-input" inputMode="url" autoCapitalize="none" maxLength={200} readOnly={busy} value={website} onChange={(e) => setWebsite(e.target.value.trim())} />
              </Field>
              {busy && <div className="ev-wait" />}
              {!busy && (
                // After a failed read the address is kept; "I don't have one" clears it.
                <button type="button" className="ev-textlink" onClick={() => (error || setWebsite(""), go(i + 1))}>
                  {error ? t.next : t.site.skip}
                </button>
              )}
            </>
          )}

          {step === "brand" && (
            <>
              <Field id="brandName" label={t.brand.brandName}>
                <input id="brandName" className="ev-input" autoComplete="organization" maxLength={80} value={brand.name} onChange={(e) => setBrand({ ...brand, name: e.target.value })} />
              </Field>
              <Field id="description" label={t.brand.description}>
                <textarea id="description" className="ev-textarea" maxLength={500} value={brand.description} onChange={(e) => setBrand({ ...brand, description: e.target.value })} />
              </Field>
              <div className="ev-pair">
                {nameField(t.brand.name)}
                {countryField}
              </div>
              {adultBox}
            </>
          )}

          {step === "you" && (
            <>
              {nameField(t.you.name)}
              {countryField}
              {adultBox}
            </>
          )}

          {error && (
            <p className="ev-notice ev-notice--bad" role="alert">
              {error}
            </p>
          )}
        </div>

        {step !== "role" && (
          <div className="ev-ask-foot">
            <button type="button" className="ev-btn ev-btn--secondary" disabled={busy} onClick={() => go(i - 1)}>
              {t.back}
            </button>
            <button type="submit" className="ev-btn ev-btn--violet" disabled={!ready[step] || busy} aria-busy={busy}>
              {action}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
