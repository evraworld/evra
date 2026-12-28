import { expect, it } from "vitest";
import { signingError } from "@/lib/auth/passkey-error";

const RAW = "The operation either timed out or was not allowed. See: https://www.w3.org/TR/webauthn-2/#sctn-privacy-considerations-client.";

it("explains a refused passkey in plain words, however it is wrapped", () => {
  const refused = Object.assign(new Error(RAW), { name: "NotAllowedError" });
  for (const e of [refused, new Error(RAW), new Error("Signing failed", { cause: refused })]) expect(signingError(e)).toBe("Your device didn't confirm it's you, so nothing was signed. Try again.");
});

it("keeps the app's own messages, and has one for anything else", () => {
  expect(signingError(new Error("This is your last signer."))).toBe("This is your last signer.");
  expect(signingError("odd")).toBe("That didn't work. Try again.");
});
