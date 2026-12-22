// The public Stellar testnet deployment the app talks to. Everything here is public: addresses,
// hashes and URLs. Safe to import from the browser and the server alike.

/** Unset, the app runs on the simulated chain. Set to "testnet", it uses Stellar testnet. */
export const onTestnet = () => process.env.NEXT_PUBLIC_EVRA_CHAIN === "testnet";

export const TESTNET = {
  rpcUrl: "https://soroban-testnet.stellar.org",
  networkPassphrase: "Test SDF Network ; September 2015",
  /** OpenZeppelin's smart account (stellar-accounts v0.8.0), as pinned by the Smart Account Kit. */
  accountWasmHash: "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1",
  webauthnVerifier: "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F",
  /** Test USDC is the asset Circle issues on testnet. */
  usdcIssuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
  /**
   * Pays network fees for smart accounts, which can't pay their own. SDF runs this one for testnet;
   * EVRA holds no fee account. It refuses calls from web pages, so browsers go through /api/chain/relay.
   */
  /** Gives any new testnet address free test XLM. */
  friendbot: "https://friendbot.stellar.org",
  relayerUpstream: process.env.EVRA_RELAYER_URL ?? "https://smart-account-relayer-proxy.sdf-ecosystem.workers.dev",
} as const;
