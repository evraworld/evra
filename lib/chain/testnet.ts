// The public Stellar testnet deployment the app talks to. Everything here is public: addresses,
// hashes and URLs. Safe to import from the browser and the server alike.

/** Unset, the app runs on the simulated chain. Set to "testnet", it uses Stellar testnet. */
export const onTestnet = () => process.env.NEXT_PUBLIC_EVRA_CHAIN === "testnet";

/** How often the network closes a ledger. Signatures run out at a ledger number, not at a time. */
export const SECS_PER_LEDGER = 5;

export const TESTNET = {
  rpcUrl: "https://soroban-testnet.stellar.org",
  networkPassphrase: "Test SDF Network ; September 2015",
  /** OpenZeppelin's smart account (stellar-accounts v0.8.0), as pinned by the Smart Account Kit. */
  accountWasmHash: "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1",
  webauthnVerifier: "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F",
  /** Test USDC is the asset Circle issues on testnet. */
  usdcIssuer: process.env.NEXT_PUBLIC_EVRA_USDC_ISSUER ?? "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
  /**
   * Pays network fees for smart accounts, which can't pay their own. SDF runs this one for testnet;
   * EVRA holds no fee account. It refuses calls from web pages, so browsers go through /api/chain/relay.
   */
  /**
   * EVRA's contracts, deployed by contracts/scripts/deploy-testnet.sh. Stellar wipes testnet a few times a
   * year, so a new deployment can be used without a code change.
   */
  dealTerms: process.env.NEXT_PUBLIC_EVRA_DEAL_TERMS ?? "CCDQMIVWI6IGLE4IIQE6HHKIZUYZAHDTZCW3MGGSGLYF4NMTSGZVGGIR",
  disputeGate: process.env.NEXT_PUBLIC_EVRA_DISPUTE_GATE ?? "CCTN27HELVOEBHBZU3OQEL3SGJBDFISOV23X5WKAJQE4RKHUTIDGSEXQ",
  /** The Trustless Work escrow code that dealTerms accepts. */
  escrowWasmHash: "ec4219cb3725f17cfbb5cc0af3adf47db6f71a16448bf287cfe7f5b45219cf7c",
  /** Gives any new testnet address free test XLM. */
  friendbot: "https://friendbot.stellar.org",
  relayerUpstream: process.env.EVRA_RELAYER_URL ?? "https://smart-account-relayer-proxy.sdf-ecosystem.workers.dev",
} as const;
