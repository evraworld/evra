/** The address people reach this copy of the app at, e.g. testnet.evra.world. */
export const siteHost = () => new URL(process.env.APP_ORIGIN ?? "http://localhost:3000").host;
