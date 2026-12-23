import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The embedded Postgres ships WASM and data files that must load from node_modules, not a bundle.
  serverExternalPackages: ["@electric-sql/pglite"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // No other site may show EVRA in a frame, where it could trick someone into signing.
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Claim and reply links carry a one-time token in their path.
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
    ];
  },
  async rewrites() {
    // evra.world/@handle is every creator's public kit and link page.
    return [{ source: "/@:handle", destination: "/kit/:handle" }];
  },
};

export default nextConfig;
