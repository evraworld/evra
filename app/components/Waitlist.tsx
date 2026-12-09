"use client";

import { useEffect, useState } from "react";
import { useIsMobile } from "./useIsMobile";
import { useLang } from "./LanguageContext";

type Role = "creator" | "brand";
const ROLES: Role[] = ["creator", "brand"];

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const stripAt = (s: string) => s.trim().replace(/^@+/, "");

const CARD_SRC = "/assets/company/waitlist.png";
const CARD_W = 1145;
const CARD_INK = "#d9b8f7";
const padNum = (n: number) => "#" + String(n).padStart(4, "0");

async function renderCard(name: string, num: number): Promise<Blob> {
  const img = new Image();
  img.src = CARD_SRC;
  await img.decode();
  const family =
    getComputedStyle(document.documentElement)
      .getPropertyValue("--font-mono")
      .trim() || "monospace";
  await document.fonts.load(`32px ${family}`);

  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);

  const s = canvas.width / CARD_W;
  ctx.fillStyle = CARD_INK;
  ctx.shadowColor = "rgba(206,160,248,0.55)";
  ctx.shadowBlur = 6 * s;
  ctx.textBaseline = "alphabetic";

  const imprint = (text: string, x: number, y: number, maxW: number) => {
    let size = 30;
    const setFont = () => (ctx.font = `400 ${size * s}px ${family}`);
    setFont();
    while (ctx.measureText(text).width > maxW * s && size > 20) {
      size--;
      setFont();
    }
    while (ctx.measureText(text).width > maxW * s && text.length > 1)
      text = text.slice(0, -2) + "…";
    ctx.fillText(text, x * s, y * s);
  };
  imprint(name.toUpperCase(), 197, 411, 390);
  imprint(padNum(num), 654, 411, 190);

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not render card."))),
      "image/png"
    )
  );
}

const isTouch = () => window.matchMedia("(pointer: coarse)").matches;

function downloadBlob(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function XLogo({ size = 13 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden
    >
      <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
    </svg>
  );
}

function IgLogo({ size = 14 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  marginTop: 10,
  padding: "12px 0",
  background: "transparent",
  border: "none",
  fontFamily: "var(--font-mono), monospace",
  fontSize: 18,
  color: "#000",
};

const labelStyle: React.CSSProperties = {
  fontSize: 13,
  letterSpacing: "0.08em",
  color: "#3d3d3d",
  display: "flex",
  alignItems: "center",
  gap: 7,
};

// kit: an optional download (the lead magnet) handed over once someone joins.
export default function Waitlist({
  compact = false,
  kit,
}: {
  compact?: boolean;
  kit?: { href: string; label: string };
}) {
  const mob = useIsMobile();
  const { t } = useLang();
  const [role, setRole] = useState<Role | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [xHandle, setXHandle] = useState("");
  const [igHandle, setIgHandle] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [entry, setEntry] = useState<{ name: string; num: number } | null>(null);
  const [card, setCard] = useState<{ url: string; blob?: Blob } | null>(null);
  const [shareMsg, setShareMsg] = useState("");
  const cardUrl = card?.url;
  // One h1 per page: the title is the h1 only on the standalone waitlist page.
  const Heading = compact && !kit ? "h1" : "h2";

  useEffect(() => {
    if (!entry) return;
    let url: string | null = null;
    let cancelled = false;
    renderCard(entry.name, entry.num)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setCard({ url, blob });
      })
      .catch(() => !cancelled && setCard({ url: CARD_SRC }));
    return () => {
      cancelled = true;
      setCard(null);
      setShareMsg("");
      if (url) URL.revokeObjectURL(url);
    };
  }, [entry]);

  const shareText = entry ? t.waitlist.shareText(padNum(entry.num)) : "";
  const cardFile = () =>
    card?.blob &&
    new File([card.blob], `evra-waitlist-${entry?.num}.png`, {
      type: "image/png",
    });

  const nativeShare = async (file: File) => {
    if (!isTouch() || !navigator.canShare?.({ files: [file] })) return false;
    try {
      await navigator.share({ files: [file], text: shareText });
    } catch {}
    return true;
  };

  const shareX = async () => {
    const file = cardFile();
    if (!file) return;
    if (await nativeShare(file)) return;
    let copied = false;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]);
      copied = true;
    } catch {
      downloadBlob(file, file.name);
    }
    const intent = new URL("https://x.com/intent/post");
    intent.searchParams.set("text", shareText);
    intent.searchParams.set("url", window.location.origin);
    window.open(intent, "_blank", "noopener");
    setShareMsg(copied ? t.waitlist.copied : t.waitlist.saved);
  };

  const shareIg = async () => {
    const file = cardFile();
    if (!file) return;
    if (await nativeShare(file)) return;
    downloadBlob(file, file.name);
    window.open("https://www.instagram.com/", "_blank", "noopener");
    setShareMsg(t.waitlist.savedIg);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!role) return setError(t.waitlist.errRole);
    if (!EMAIL_RE.test(email)) return setError(t.waitlist.errEmail);
    if (!stripAt(xHandle) && !stripAt(igHandle))
      return setError(t.waitlist.errHandle);
    setError("");
    setPending(true);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, name, email, xHandle, igHandle }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t.waitlist.errGeneric);
      setEntry({
        name: name.trim() || "@" + (stripAt(xHandle) || stripAt(igHandle)),
        num: data.id,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.waitlist.errGeneric);
    } finally {
      setPending(false);
    }
  };

  const closeModal = () => {
    setEntry(null);
    setRole(null);
    setName("");
    setEmail("");
    setXHandle("");
    setIgHandle("");
  };

  return (
    <section
      id="waitlist"
      style={{
        padding: compact
          ? mob
            ? "80px 0 46px"
            : "110px 0 56px"
          : mob
            ? "90px 0"
            : "150px 0",
        background: "#ead1fd",
      }}
    >
      <div style={{ textAlign: "center" }}>
        <h5
          style={{
            fontFamily: "var(--font-serif), serif",
            fontSize: mob ? 22 : 28,
            fontWeight: 400,
            lineHeight: mob ? "27px" : "34px",
            letterSpacing: "-0.02em",
          }}
        >
          {t.waitlist.earlyAccess}
        </h5>
        <Heading
          style={{
            fontFamily: "var(--font-serif), serif",
            fontSize: mob ? 48 : 75,
            fontWeight: 400,
            lineHeight: mob ? "52px" : "79px",
            letterSpacing: "-0.03em",
            height: mob ? 52 : 79,
          }}
        >
          {t.waitlist.title}
          <span
            style={{
              display: "inline-block",
              width: 7,
              height: 7,
              background: "#a259f7",
              marginInlineStart: 8,
              verticalAlign: "baseline",
            }}
          />
        </Heading>
      </div>

      <div
        style={{
          maxWidth: 1100,
          margin: compact
            ? mob
              ? "32px auto 0"
              : "42px auto 0"
            : mob
              ? "50px auto 0"
              : "80px auto 0",
          padding: "0 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: mob ? 40 : compact ? 56 : 80,
          flexWrap: "wrap",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/company/waitlist.png"
          alt="EVRA waitlist"
          style={{
            width: mob ? 300 : compact ? 300 : 340,
            maxWidth: "100%",
            height: "auto",
            display: "block",
          }}
        />

        <div style={{ width: 480, maxWidth: "100%" }}>
          <form onSubmit={submit}>
            <p
              style={{
                textAlign: "center",
                fontSize: 13,
                letterSpacing: "0.08em",
                color: "#3d3d3d",
                marginBottom: 18,
              }}
            >
              {t.waitlist.imA}
            </p>
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: 14,
                marginBottom: compact ? 30 : 56,
              }}
            >
              {ROLES.map((r, i) => (
                <span
                  key={r}
                  style={{ display: "flex", alignItems: "center", gap: 14 }}
                >
                  {i > 0 && (
                    <span
                      style={{
                        fontFamily: "var(--font-serif), serif",
                        fontSize: mob ? 26 : 32,
                        color: "#3d3d3d",
                      }}
                    >
                      /
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setRole(r)}
                    style={{
                      fontFamily: "var(--font-serif), serif",
                      fontSize: mob ? 26 : 32,
                      letterSpacing: "-0.02em",
                      padding: "6px 20px",
                      border: "none",
                      cursor: "pointer",
                      background: role === r ? "#000" : "transparent",
                      color: role === r ? "#ead1fd" : "#000",
                    }}
                  >
                    {r === "creator" ? t.waitlist.creator : t.waitlist.brand}
                  </button>
                </span>
              ))}
            </div>

            <label style={{ display: "block", marginBottom: compact ? 22 : 40 }}>
              <span style={labelStyle}>{t.waitlist.name}</span>
              <input
                type="text"
                className="wl-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.waitlist.namePh}
                style={inputStyle}
              />
            </label>

            <label style={{ display: "block", marginBottom: compact ? 22 : 40 }}>
              <span style={labelStyle}>{t.waitlist.email}</span>
              <input
                type="email"
                className="wl-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.waitlist.emailPh}
                style={inputStyle}
              />
            </label>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: mob ? 20 : 32,
                marginBottom: compact ? 22 : 40,
              }}
            >
              <label style={{ display: "block" }}>
                <span style={labelStyle}>
                  <XLogo /> {t.waitlist.username}
                </span>
                <input
                  type="text"
                  className="wl-input"
                  value={xHandle}
                  onChange={(e) => setXHandle(e.target.value)}
                  placeholder={t.waitlist.handlePh}
                  style={{ ...inputStyle, fontSize: mob ? 15 : 18 }}
                />
              </label>
              <label style={{ display: "block" }}>
                <span style={labelStyle}>
                  <IgLogo /> {t.waitlist.username}
                </span>
                <input
                  type="text"
                  className="wl-input"
                  value={igHandle}
                  onChange={(e) => setIgHandle(e.target.value)}
                  placeholder={t.waitlist.handlePh}
                  style={{ ...inputStyle, fontSize: mob ? 15 : 18 }}
                />
              </label>
            </div>

            <p
              style={{
                minHeight: 20,
                fontSize: 13,
                color: "#7b2fe0",
                marginBottom: 16,
              }}
            >
              {error}
            </p>

            <button
              type="submit"
              disabled={pending}
              style={{
                width: "100%",
                padding: "16px 24px",
                background: "#000",
                color: "#ead1fd",
                border: "none",
                borderRadius: 6,
                fontFamily: "var(--font-mono), monospace",
                fontSize: 15,
                letterSpacing: "0.08em",
                cursor: pending ? "wait" : "pointer",
                opacity: pending ? 0.7 : 1,
              }}
            >
              {pending ? t.waitlist.joining : t.waitlist.submit}
            </button>
          </form>
        </div>
      </div>

      {/* confirmation card */}
      {entry && (
        <div
          onClick={closeModal}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 300,
            background: "rgba(10,10,10,0.65)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "relative",
              width: 440,
              maxWidth: "100%",
              maxHeight: "92vh",
              overflowY: "auto",
              background: "#000",
              padding: "18px 24px 24px",
              color: "#ead1fd",
              fontFamily: "var(--font-mono), monospace",
            }}
          >
            <button
              onClick={closeModal}
              aria-label="Close"
              style={{
                position: "absolute",
                top: 12,
                right: 12,
                zIndex: 1,
                background: "none",
                border: "none",
                color: "#ead1fd",
                fontSize: 20,
                cursor: "pointer",
                lineHeight: 1,
                padding: 4,
              }}
            >
              ✕
            </button>

            <div
              style={{
                width: "100%",
                maxHeight: "62vh",
                aspectRatio: "1145 / 1374",
                margin: "0 auto",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {cardUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={cardUrl}
                  alt={t.waitlist.cardAlt(entry.name, padNum(entry.num))}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    display: "block",
                  }}
                />
              ) : (
                <p style={{ fontSize: 13, letterSpacing: "0.08em", opacity: 0.7 }}>
                  {t.waitlist.printing}
                </p>
              )}
            </div>

            <p
              style={{
                textAlign: "center",
                fontSize: 12,
                letterSpacing: "0.08em",
                opacity: 0.75,
                margin: "14px 0 12px",
              }}
            >
              {t.waitlist.shareSpot}
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
              }}
            >
              {[
                { label: t.waitlist.postX, icon: <XLogo size={14} />, onClick: shareX },
                { label: t.waitlist.instagram, icon: <IgLogo size={15} />, onClick: shareIg },
              ].map((b) => (
                <button
                  key={b.label}
                  onClick={b.onClick}
                  disabled={!cardUrl}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    padding: "13px 12px",
                    background: "transparent",
                    color: "#ead1fd",
                    border: "1px solid #ead1fd",
                    borderRadius: 6,
                    fontFamily: "var(--font-mono), monospace",
                    fontSize: 13,
                    letterSpacing: "0.08em",
                    cursor: cardUrl ? "pointer" : "wait",
                    opacity: cardUrl ? 1 : 0.5,
                  }}
                >
                  {b.icon}
                  {b.label}
                </button>
              ))}
            </div>

            <p
              style={{
                minHeight: 18,
                marginTop: 10,
                fontSize: 12,
                textAlign: "center",
                color: "#cea0f8",
              }}
            >
              {shareMsg}
            </p>

            {kit && (
              <a
                href={kit.href}
                download
                style={{
                  display: "block",
                  marginTop: 8,
                  padding: "14px 24px",
                  textAlign: "center",
                  background: "#a259f7",
                  color: "#0a0a0a",
                  borderRadius: 6,
                  fontSize: 15,
                  letterSpacing: "0.08em",
                }}
              >
                {kit.label}
              </a>
            )}

            <button
              onClick={closeModal}
              style={{
                width: "100%",
                marginTop: 8,
                padding: "14px 24px",
                background: "#ead1fd",
                color: "#0a0a0a",
                border: "none",
                borderRadius: 6,
                fontFamily: "var(--font-mono), monospace",
                fontSize: 15,
                letterSpacing: "0.08em",
                cursor: "pointer",
              }}
            >
              {t.waitlist.done}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
