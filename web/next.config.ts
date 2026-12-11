import path from "node:path";

import type { NextConfig } from "next";

// SCOUTLENS_DIST_DIR isolates the test-only fixture export build (scoutlens-uze.7)
// from the production `.next`/`out`; production builds leave it unset.
// Next.js joins `distDir` onto the project directory, so an absolute Windows
// path must be converted to a relative one before it is handed to the config.
const distDir =
  process.env.SCOUTLENS_DIST_DIR === undefined
    ? undefined
    : path.relative(process.cwd(), process.env.SCOUTLENS_DIST_DIR).replaceAll("\\", "/");

// SCOUTLENS_BASE_PATH serves the export from a subpath instead of the origin
// root (scoutlens-jtt.7.2). GitHub Pages for a project repository serves at
// `/<repo>/`, and every asset reference this export emits is root-absolute, so
// without it the deployed site 404s on its own JavaScript.
//
// Opt-in rather than hard-coded: the default build, every unit test and the
// whole e2e suite run at the root, and a base path baked in would make local
// development differ from what CI checks. Next derives `assetPrefix` from
// `basePath` for a static export, so setting one is enough.
const basePath = process.env.SCOUTLENS_BASE_PATH?.trim() || undefined;

// The bundle needs the base path as well (scoutlens-6yh). Next prefixes its own
// routes, links and assets, but never a URL the application builds itself, and
// the Explorer fetches every profile but the prerendered one at runtime. On
// Pages those requests went to the origin root and 404ed. Derived here, from the
// one variable above, so the routes and the data can never disagree about where
// the site lives.
const publicEnv = { NEXT_PUBLIC_SCOUTLENS_BASE_PATH: basePath ?? "" };

// SCOUTLENS_BUILD_ID names the commit a build came from (scoutlens-uze.20).
//
// Next generates a random 21-character build ID per build and embeds it in
// every page's flight payload and in `_next/static/<buildId>/`. Two builds of
// an identical tree therefore differ, which cost two real things: a no-op
// deploy could not be told apart from a real one by digest, and the served site
// could not say which commit produced it -- `scoutlens-vif.6` had to read that
// off an Actions log.
//
// Deriving it from the commit fixes both at once. The fallback is a fixed
// literal rather than a timestamp or a random value on purpose: it is what
// makes `pnpm build:reproducible` a usable check locally, where there is no
// commit to name.
//
// Read at call time, not captured at module load, so the mechanism is testable
// without reloading the module.
const LOCAL_BUILD_ID = "scoutlens-local";

const nextConfig: NextConfig = {
  generateBuildId: async () => process.env.SCOUTLENS_BUILD_ID?.trim() || LOCAL_BUILD_ID,
  output: "export",
  trailingSlash: true,
  ...(distDir === undefined ? {} : { distDir }),
  ...(basePath === undefined ? {} : { basePath }),
  env: publicEnv,
  images: {
    unoptimized: true,
  },
  poweredByHeader: false,
};

export default nextConfig;
