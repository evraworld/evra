/** What to tell someone when signing fails. The browser's own passkey messages aren't written for people. */
export function signingError(e: unknown, fallback = "That didn't work. Try again.") {
  if (!(e instanceof Error)) return fallback;
  for (let x: unknown = e; x instanceof Error; x = x.cause) if (x.name === "NotAllowedError" || x.message.includes("w3.org")) return "Your device didn't confirm it's you, so nothing was signed. Try again.";
  return e.message || fallback;
}
