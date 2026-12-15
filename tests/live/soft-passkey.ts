import { createHash, generateKeyPairSync, randomBytes, sign as ecdsaSign, type KeyObject } from "node:crypto";
import { isoCBOR } from "@simplewebauthn/server/helpers";
import type { SmartAccountConfig } from "smart-account-kit";

// A passkey in software, for live tests only: it answers WebAuthn requests the way a phone's
// authenticator does, with a P-256 key that lives in this process and is gone when it exits.

const b64u = (b: Uint8Array) => Buffer.from(b).toString("base64url");
const sha256 = (b: Uint8Array | string) => createHash("sha256").update(b).digest();

const UP_UV = 0x05; // user present and verified
const UP_UV_AT = 0x45; // plus attested credential data

export function softPasskey(origin: string): NonNullable<SmartAccountConfig["webAuthn"]> {
  const rpIdHash = sha256(new URL(origin).hostname);
  const keys = new Map<string, KeyObject>();
  const clientData = (type: string, challenge: string) => Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));

  return {
    async startRegistration({ optionsJSON }) {
      const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
      const id = randomBytes(32);
      keys.set(b64u(id), privateKey);

      const jwk = publicKey.export({ format: "jwk" });
      const cose = new Map<number, number | Uint8Array>([
        [1, 2], // EC2
        [3, -7], // ES256
        [-1, 1], // P-256
        [-2, Buffer.from(jwk.x!, "base64url")],
        [-3, Buffer.from(jwk.y!, "base64url")],
      ]);
      const idLength = Buffer.alloc(2);
      idLength.writeUInt16BE(id.length);
      const authData = Buffer.concat([rpIdHash, Buffer.from([UP_UV_AT]), Buffer.alloc(4), Buffer.alloc(16), idLength, id, isoCBOR.encode(cose)]);
      const attestation = new Map<string, string | Uint8Array | Map<never, never>>([
        ["fmt", "none"],
        ["attStmt", new Map<never, never>()],
        ["authData", new Uint8Array(authData)],
      ]);

      return {
        id: b64u(id),
        rawId: b64u(id),
        type: "public-key",
        authenticatorAttachment: "platform",
        clientExtensionResults: {},
        response: {
          clientDataJSON: b64u(clientData("webauthn.create", optionsJSON.challenge)),
          attestationObject: b64u(isoCBOR.encode(attestation)),
          authenticatorData: b64u(authData),
          publicKey: b64u(publicKey.export({ format: "der", type: "spki" })),
          publicKeyAlgorithm: -7,
          transports: ["internal"],
        },
      };
    },

    async startAuthentication({ optionsJSON }) {
      const id = optionsJSON.allowCredentials?.[0]?.id ?? [...keys.keys()][0];
      const key = keys.get(id);
      if (!key) throw new Error("This software passkey doesn't hold that credential.");
      const authData = Buffer.concat([rpIdHash, Buffer.from([UP_UV]), Buffer.alloc(4)]);
      const json = clientData("webauthn.get", optionsJSON.challenge);
      const signature = ecdsaSign("sha256", Buffer.concat([authData, sha256(json)]), key);
      return {
        id,
        rawId: id,
        type: "public-key",
        authenticatorAttachment: "platform",
        clientExtensionResults: {},
        response: { clientDataJSON: b64u(json), authenticatorData: b64u(authData), signature: b64u(signature) },
      };
    },
  };
}
