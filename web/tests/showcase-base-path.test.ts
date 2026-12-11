/**
 * `scoutlens-6yh`. The showcase must be fetched from under the base path the
 * export is served at.
 *
 * On GitHub Pages the site lives at `/scoutlens/`, but the Explorer asked for
 * `/showcase/v2/manifest.json` at the origin root, so every profile except the
 * prerendered default failed with "The selected data file could not be loaded".
 * Next applies `basePath` to its own routes and assets, never to a URL the
 * application builds, and the e2e suite runs at the root, so nothing noticed.
 *
 * Two halves have to stay true at once: the browser fetches the base-pathed
 * URL, and the build, which reads the same files from `public/`, does not.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { createServerShowcaseRepository } from "@/content/showcase-server";
import {
  ACTIVE_SHOWCASE_MAJOR,
  StaticShowcaseRepository,
  showcaseBaseUrl,
  showcasePublicUrl,
  type ShowcaseFetch,
} from "@/contracts/showcase-repository";

const PUBLIC_ENV = "NEXT_PUBLIC_SCOUTLENS_BASE_PATH";
const BUILD_ENV = "SCOUTLENS_BASE_PATH";
const ROOT_PREFIX = `/showcase/v${ACTIVE_SHOWCASE_MAJOR}/`;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

/** Every URL the default client repository requests while loading its manifest. */
async function requestedManifestUrls(): Promise<ReadonlyArray<string>> {
  const requested: string[] = [];
  const recording: ShowcaseFetch = async (input) => {
    requested.push(input);
    return new Response(null, { status: 404 });
  };
  await expect(new StaticShowcaseRepository(recording).getManifest()).rejects.toThrow("HTTP 404");
  return requested;
}

describe("the browser fetches the showcase from under the base path", () => {
  it("asks the origin root when the export is served there", async () => {
    vi.stubEnv(PUBLIC_ENV, "");
    expect(showcasePublicUrl()).toBe(ROOT_PREFIX);
    expect(await requestedManifestUrls()).toEqual([`${ROOT_PREFIX}manifest.json`]);
  });

  it("asks the Pages subpath when the export is served there", async () => {
    vi.stubEnv(PUBLIC_ENV, "/scoutlens");
    expect(showcasePublicUrl()).toBe(`/scoutlens${ROOT_PREFIX}`);
    expect(await requestedManifestUrls()).toEqual([`/scoutlens${ROOT_PREFIX}manifest.json`]);
  });

  it("does not double the separator when the base path ends in a slash", () => {
    vi.stubEnv(PUBLIC_ENV, "/scoutlens/");
    expect(showcasePublicUrl()).toBe(`/scoutlens${ROOT_PREFIX}`);
  });

  it("leaves the location inside the export unprefixed", () => {
    vi.stubEnv(PUBLIC_ENV, "/scoutlens");
    expect(showcaseBaseUrl()).toBe(ROOT_PREFIX);
  });
});

describe("the build still reads the showcase from public/", () => {
  it("loads the manifest from disk under a base path", async () => {
    vi.stubEnv(PUBLIC_ENV, "/scoutlens");
    const manifest = await createServerShowcaseRepository().getManifest();
    expect(manifest.schema_version.startsWith(`${ACTIVE_SHOWCASE_MAJOR}.`)).toBe(true);
  });
});

describe("next.config.ts hands the base path to the bundle", () => {
  async function loadConfig() {
    vi.resetModules();
    return (await import("../next.config")).default;
  }

  it("exposes the same base path it routes under", async () => {
    vi.stubEnv(BUILD_ENV, "/scoutlens");
    const config = await loadConfig();
    expect(config.basePath).toBe("/scoutlens");
    expect(config.env?.[PUBLIC_ENV]).toBe("/scoutlens");
  });

  it("exposes an empty base path for a root build", async () => {
    vi.stubEnv(BUILD_ENV, "");
    const config = await loadConfig();
    expect(config.basePath).toBeUndefined();
    expect(config.env?.[PUBLIC_ENV]).toBe("");
  });
});
