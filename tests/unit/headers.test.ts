import { expect, it } from "vitest";
import nextConfig from "@/next.config";

it("lets no other site show EVRA in a frame, where it could trick someone into signing", async () => {
  const [all] = await nextConfig.headers!();
  expect(all.source).toBe("/:path*");
  const header = Object.fromEntries(all.headers.map((h) => [h.key.toLowerCase(), h.value]));
  expect(header["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(header["x-content-type-options"]).toBe("nosniff");
  // Claim and reply links carry a one-time token in their path, so no other site is told the address.
  expect(header["referrer-policy"]).toBe("same-origin");
});
