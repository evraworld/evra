// Safe to import in the browser: the forms and the API share this check.
const PROFILE_LINK = /^(?:https?:\/\/)?(?:www\.|m\.)?(?:instagram|tiktok|youtube)\.com\/(?!watch\b)@?([^/?#]+)\/?(?:[?#].*)?$/i;
// YouTube allows names in any script, so this isn't limited to a-z.
const SOCIAL_HANDLE = /^[\p{L}\p{M}\p{N}_.·-]{1,60}$/u;

export const BAD_SOCIAL_HANDLE = "That doesn't look like a username. Type it as it appears on your profile, like @yourname, or paste your profile link.";

// People type "@name" or paste a profile link. Returns the bare username, or null if it can't be one.
export function socialHandle(raw: string): string | null {
  const typed = raw.trim();
  const name = (typed.match(PROFILE_LINK)?.[1] ?? typed).toLowerCase().replace(/^@+/, "");
  return SOCIAL_HANDLE.test(name) ? name : null;
}
