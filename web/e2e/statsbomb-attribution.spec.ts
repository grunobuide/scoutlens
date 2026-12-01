/**
 * StatsBomb's logo on every route (`scoutlens-jtt.25`, `D078`).
 *
 * The StatsBomb Public Data User Agreement (clause 1.4) requires its logo on
 * published analysis of its data, and every route publishes the replication
 * in its provider boundary. The landing's provenance drawer credits it a
 * second time. The logo is this site's own copy of StatsBomb's file, so it
 * loads from the page's origin. It must also decode: a broken image keeps its
 * alt text and would pass a markup check.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";

import { waitForStablePage } from "./helpers";

const ROUTES = ["/", "/science/", "/lab/", "/case-study/"] as const;

/** `web/src/assets/attribution/statsbomb-logo.png`, as StatsBomb supplies it. */
const NATURAL = { width: 5885, height: 943 };

async function expectLogo(page: Page, logo: Locator): Promise<void> {
  await expect(logo).toHaveAttribute("alt", "StatsBomb");
  // It loads lazily, below the fold; bring it into view, then wait for it.
  await logo.scrollIntoViewIfNeeded();
  await expect
    .poll(() => logo.evaluate((img: HTMLImageElement) => (img.complete ? img.naturalWidth : 0)))
    .toBe(NATURAL.width);

  const src = new URL(await logo.evaluate((img: HTMLImageElement) => img.currentSrc), page.url());
  expect(src.origin, "the logo is served by this site, not hotlinked").toBe(new URL(page.url()).origin);
  expect(src.pathname).toMatch(/\/_next\/static\/media\/statsbomb-logo\.[\w-]+\.png$/);

  // Rendered at the file's own aspect ratio: not stretched, squashed or cropped.
  const box = await logo.boundingBox();
  expect(box).not.toBeNull();
  const ratio = box === null ? 0 : box.width / box.height;
  expect(ratio).toBeCloseTo(NATURAL.width / NATURAL.height, 1);
}

test.describe("StatsBomb attribution (scoutlens-jtt.25)", () => {
  for (const route of ROUTES) {
    test(`${route} credits the replication with StatsBomb's logo`, async ({ page }) => {
      await page.goto(route);
      await waitForStablePage(page);
      const logo = page.locator(".provider-boundary__card--replication img.attribution-logo");
      await expect(logo).toHaveCount(1);
      await expectLogo(page, logo);
    });
  }

  test("the landing's source cards credit it beside the aggregate-only statement", async ({ page }) => {
    await page.goto("/");
    await waitForStablePage(page);
    const card = page.locator(".source-grid article").filter({ has: page.locator("img.attribution-logo") });
    await expect(card).toHaveCount(1);
    await expect(card.locator("h2")).toHaveText("Aggregate replication only");
    await expectLogo(page, card.locator("img.attribution-logo"));
  });
});
