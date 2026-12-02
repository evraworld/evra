import { describe, expect, it } from "vitest";
import { addressKind, encodeAddress, explorerUrl, isAddress, shortAddress, walletInputProblem } from "@/lib/chain/address";

// Vectors from the StrKey spec (SEP-23).
const G = "GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ";
const C = "CA3D5KRYM6CB7OWQ6TWYRR3Z4T7GNZLKERYNZGGA5SOAOPIFY6YQGAXE";

describe("stellar addresses", () => {
  it("accepts valid account and contract addresses", () => {
    expect(addressKind(G)).toBe("account");
    expect(addressKind(C)).toBe("contract");
    expect(isAddress(G, "account")).toBe(true);
    expect(isAddress(C, "account")).toBe(false);
  });

  it("rejects a typo, a wrong length, lowercase and secret seeds", () => {
    const typo = G.slice(0, 10) + (G[10] === "A" ? "B" : "A") + G.slice(11);
    expect(isAddress(typo)).toBe(false);
    expect(isAddress(G.slice(1))).toBe(false);
    expect(isAddress(G.toLowerCase())).toBe(false);
    expect(isAddress("SBGWSG6BTNCKCOB3DIFBGCVMUPQFYPA2G4O34RMTB343OYPXU5DJDVMN")).toBe(false);
  });

  it("encodes a payload back into the same address", () => {
    const payload = (a: string) => {
      const bits = [...a].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
      return Uint8Array.from({ length: 32 }, (_, i) => parseInt(bits.slice(8 + i * 8, 16 + i * 8), 2));
    };
    expect(encodeAddress("account", payload(G))).toBe(G);
    expect(encodeAddress("contract", payload(C))).toBe(C);
    expect(addressKind(encodeAddress("contract", new Uint8Array(32).fill(7)))).toBe("contract");
    expect(() => encodeAddress("account", new Uint8Array(31))).toThrow();
  });

  it("explains what's wrong with a pasted wallet address", () => {
    expect(walletInputProblem(` ${G} `)).toBeNull();
    expect(walletInputProblem("")).toMatch(/Paste/);
    expect(walletInputProblem("SBGWSG6BTNCKCOB3DIFBGCVMUPQFYPA2G4O34RMTB343OYPXU5DJDVMN")).toMatch(/secret key/);
    expect(walletInputProblem(C)).toMatch(/contract address/);
    expect(walletInputProblem(G.slice(0, -1) + (G.endsWith("A") ? "B" : "A"))).toMatch(/typo/);
    expect(walletInputProblem("GABC")).toMatch(/56 characters/);
  });

  it("builds testnet explorer links and short labels", () => {
    expect(explorerUrl.address(G)).toBe(`https://stellar.expert/explorer/testnet/account/${G}`);
    expect(explorerUrl.address(C)).toBe(`https://stellar.expert/explorer/testnet/contract/${C}`);
    expect(explorerUrl.tx("abc")).toBe("https://stellar.expert/explorer/testnet/tx/abc");
    expect(shortAddress(G)).toBe("GA7Q…VSGZ");
  });
});
