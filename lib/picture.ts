import { z } from "zod";

// A creator's picture is either one of Evie's colours ("evie:mint") or a small photo kept in the profile itself.
export const EVIES = {
  lavender: { bg: "#ead1fd", filter: "none" },
  violet: { bg: "#6a1fd0", filter: "none" },
  ink: { bg: "#17111f", filter: "none" },
  sky: { bg: "#cfe8ff", filter: "hue-rotate(-45deg)" },
  mint: { bg: "#c9f2dd", filter: "hue-rotate(-105deg)" },
  sun: { bg: "#ffe7a8", filter: "hue-rotate(150deg) saturate(1.3)" },
  rose: { bg: "#ffd3e1", filter: "hue-rotate(65deg)" },
} as const;
export type EvieColour = keyof typeof EVIES;
export const EVIE_COLOURS = Object.keys(EVIES) as EvieColour[];

export const evieOf = (src?: string | null) => (src?.startsWith("evie:") ? (EVIES[src.slice(5) as EvieColour] ?? null) : null);

const PHOTO = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/;
export const photoOf = (src?: string | null) => {
  const m = src?.match(PHOTO);
  return m ? { type: m[1], data: Buffer.from(m[2], "base64") } : null;
};

export const AvatarInput = z.union([z.enum(EVIE_COLOURS.map((c) => `evie:${c}` as const)), z.string().max(200_000).regex(PHOTO)]);

// Photos are served from their own address, so a page listing fifty people doesn't carry fifty photos.
export const avatarSrc = (userId: string, avatar: string | null | undefined, updatedAt: Date) => (!avatar ? null : avatar.startsWith("data:") ? `/api/avatar/${userId}?v=${updatedAt.getTime()}` : avatar);
