import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SiteHeader } from "@/components/site-header";

/**
 * `scoutlens-vif.4`, renamed by `scoutlens-rdz.31` (D079). The display brand is
 * Player Fingerprints; every technical identifier stays `scoutlens`. Those are
 * two different names on purpose, and this file is the test that keeps them
 * apart.
 *
 * The frozen fields come from `docs/public-identity-contract.md` §1, and the
 * do-not-rename inventory from §4. The interesting half is the second one: a
 * future "let's finish the rename" pass would look like tidying and would
 * break published deep links, import paths and artifact digests.
 */

const BRAND = "Player Fingerprints";
const MONOGRAM = "PF";
const DESCRIPTOR = "A case study in evaluation";
/** The `/lab/` route's label in the nav and its page title (D079). */
const EXPLORER = "Explorer";

/** `ScoutLens` until D058, `Yumusarái Labs` until D079. */
const RETIRED = "ScoutLens";
const RETIRED_LABS = /Yumusar[aá]i/i;

const REPO_ROOT = resolve("..");

describe("the frozen display identity", () => {
  it("names the brand in the header, and neither retired name", () => {
    const markup = renderToStaticMarkup(<SiteHeader />);
    expect(markup).toContain(BRAND);
    expect(markup).not.toContain(RETIRED);
    expect(markup).not.toMatch(RETIRED_LABS);
    // "Lab" named the product until D079. The route is still /lab/, so the
    // href stays; no label may say it.
    expect(markup).not.toMatch(/>[^<]*\bLabs?\b[^<]*</);
  });

  it("carries the monogram as decoration, so a screen reader hears the name once", () => {
    const markup = renderToStaticMarkup(<SiteHeader />);
    expect(markup).toContain(`aria-hidden="true"`);
    expect(markup).toContain(`>${MONOGRAM}<`);
    expect(markup).not.toContain("YL<");
    expect(markup).not.toContain("SL<");
    expect(markup).toContain(`aria-label="${BRAND} home"`);
  });

  it("labels /lab/ as the explorer in the nav and in the page title", async () => {
    // D079: the route is where the case study's evidence is explored. Its URL
    // is unchanged, because the shareable deep links point at it.
    const markup = renderToStaticMarkup(<SiteHeader />);
    // Next's Link drops the trailing slash outside the build; the export adds it.
    expect(markup).toMatch(new RegExp(`<a [^>]*href="/lab/?"[^>]*>${EXPLORER}</a>`));

    const lab = await readFile(resolve("src", "app", "lab", "page.tsx"), "utf8");
    expect(lab).toContain(`title: "${EXPLORER}",`);
  });

  it("puts the descriptor under the wordmark and in the landing eyebrow", async () => {
    // D075 placed it, D079 worded it: under the wordmark, outside the link, so
    // the link's accessible name is still the brand alone.
    const markup = renderToStaticMarkup(<SiteHeader />);
    expect(markup).toContain(`<p class="site-brand__descriptor">${DESCRIPTOR}</p>`);
    const homeLink = markup.match(/<a class="wordmark"[^>]*>([\s\S]*?)<\/a>/)?.[1] ?? "";
    expect(homeLink, "the home link was not rendered").not.toBe("");
    expect(homeLink).not.toContain(DESCRIPTOR);

    // `scoutlens-rdz.8`: the landing eyebrow lives in the hero component.
    const landing = await readFile(resolve("src", "components", "landing-hero.tsx"), "utf8");
    expect(landing).toContain(`<p className="eyebrow">${DESCRIPTOR}</p>`);
  });

  // `layout.tsx` is read as source rather than imported: it calls
  // `next/font/local`, which only exists inside the Next build, so importing
  // it here would test the bundler rather than the metadata.
  it("uses the brand in the title default, the title template and applicationName", async () => {
    const layout = await readFile(resolve("src", "app", "layout.tsx"), "utf8");
    expect(layout).toContain(`default: "${BRAND} — a case study in evaluation",`);
    expect(layout).toContain(`template: "%s — ${BRAND}",`);
    expect(layout).toContain(`applicationName: "${BRAND}",`);
    expect(layout).not.toContain(RETIRED);
    expect(layout).not.toMatch(RETIRED_LABS);
  });

  it("leaves the description alone: it describes the work, not the publisher", async () => {
    const layout = await readFile(resolve("src", "app", "layout.tsx"), "utf8");
    // The description is about the research, and a rename has no business in
    // it. Asserted by its exact text so a name cannot be slipped in later.
    expect(layout).toContain(
      '"An evidence-first exploration of stable statistical fingerprints in football event data."',
    );
  });
});

describe("the do-not-rename inventory", () => {
  it("keeps every technical identifier on scoutlens", async () => {
    // Each of these would break something real if renamed: published deep
    // links and release-asset URLs, the fail-closed contract string validated
    // at the web boundary, and the import path printed in the README as a
    // reproduction command.
    const [layout, science, story, packageJson] = await Promise.all([
      readFile(resolve("src", "app", "layout.tsx"), "utf8"),
      readFile(resolve("src", "app", "science", "page.tsx"), "utf8"),
      readFile(resolve("src", "components", "research-story.tsx"), "utf8"),
      readFile(resolve("package.json"), "utf8"),
    ]);

    expect(science).toContain("github.com/grunobuide/scoutlens");
    expect(story).toContain("github.com/grunobuide/scoutlens");
    expect(JSON.parse(packageJson).name).not.toContain("fingerprints");

    // The layout is the file that changed most; it must not have acquired a
    // technical rename along the way.
    expect(layout).not.toContain("player-fingerprints");
  });

  it("keeps the artifact contract string, which is validated fail-closed", async () => {
    const manifest = JSON.parse(
      await readFile(resolve(REPO_ROOT, "public", "showcase", "v2", "manifest.json"), "utf8"),
    ) as { contract: string; source: { redistribution_note: string } };

    expect(manifest.contract).toBe("scoutlens.showcase");

    // The one reader-facing occurrence of the old name that this rename
    // cannot touch. It is baked into a content-addressed artifact whose
    // digest is pinned by config/showcase-payload-pack.json and belongs to an
    // already published release asset; rewording it would change the dataset
    // identity the case study and release manifest both quote.
    //
    // Contract §5: the standard is not "no old brand on the active surface",
    // which was never achievable, but "no *unexplained* old brand". This
    // assertion exists so that a future reader who finds that string on the
    // page finds this explanation with it, rather than filing it as a defect.
    expect(manifest.source.redistribution_note).toContain(RETIRED);
  });

  it("still pins the same dataset and representation", async () => {
    const pack = JSON.parse(
      await readFile(resolve(REPO_ROOT, "config", "showcase-payload-pack.json"), "utf8"),
    ) as { dataset_version: string; representation: { id: string } };

    expect(pack.dataset_version).toBe("wyscout-2017-18-v2-332766e3a822");
    expect(pack.representation.id).toBe("rep-f018e6041ccbad10");
  });
});

describe("the scientific surface is untouched by a rename", () => {
  it("does not put the brand anywhere near a claim, caveat or metric", async () => {
    // A rebrand has no business inside the evidence. If the brand appears in
    // any of these, a name-only replacement reached further than it should.
    for (const file of [
      resolve("src", "components", "research-story.tsx"),
      resolve("src", "components", "lab-explorer.tsx"),
      resolve("src", "content", "evidence-explanations.ts"),
    ]) {
      const source = await readFile(file, "utf8");
      expect(source, `${file} should not mention the display brand`).not.toContain(BRAND);
    }
  });

  it("leaves the fail-closed integrity message fail-closed", async () => {
    const source = await readFile(resolve("src", "content", "showcase-lab.ts"), "utf8");
    // The name in the sentence changed. The sentence's job did not: it still
    // says nothing was rendered, and the state is still retryable.
    expect(source).toContain(`"${BRAND} stopped before rendering any profile values.`);
    expect(source).toContain("This profile does not match the active manifest");
    expect(source).toContain("Integrity check failed");
  });
});
