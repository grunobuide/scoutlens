import { expect, test, type Page } from "@playwright/test";

/**
 * `scoutlens-rdz.32` (D080). What a link preview reads from each route: its
 * own title and description, the card, and the icon. The e2e build has no base
 * path, so the image URL names the production origin at its root here; the
 * deploy build puts it under `/scoutlens/`, which the production check of the
 * bead confirms.
 */

const ROUTES = ["/", "/lab/", "/science/", "/case-study/"] as const;

async function meta(page: Page, key: string) {
  const attribute = key.startsWith("og:") ? "property" : "name";
  return page.locator(`meta[${attribute}="${key}"]`).getAttribute("content");
}

for (const route of ROUTES) {
  test(`${route} describes itself in its link preview`, async ({ page }) => {
    await page.goto(route);

    expect(await meta(page, "og:title")).toBe(await page.title());
    expect(await meta(page, "og:description")).toBe(await meta(page, "description"));
    expect(await meta(page, "og:site_name")).toBe("Player Fingerprints");
    expect(await meta(page, "og:type")).toBe("website");
    expect(await meta(page, "twitter:card")).toBe("summary_large_image");

    const image = new URL((await meta(page, "og:image")) ?? "");
    expect(image.origin).toBe("https://grunobuide.github.io");
    expect(image.pathname).toMatch(/\/opengraph-image\.png$/);
    expect(await meta(page, "og:image:width")).toBe("1200");
    expect(await meta(page, "og:image:height")).toBe("627");
    expect(await meta(page, "og:image:alt")).toContain("not proof of playing style");
  });
}

test("the card and the icon are served", async ({ page, request }) => {
  await page.goto("/case-study/");
  const image = new URL((await meta(page, "og:image")) ?? "");
  const icon = await page.locator('link[rel="icon"]').getAttribute("href");
  expect(icon).toMatch(/\/icon\.png/);

  // The same paths, from the server under test rather than from production.
  // The bytes are checked, not the content type: the test server has no PNG
  // mapping, and production's header is the bead's own check against Pages.
  for (const path of [`${image.pathname}${image.search}`, icon ?? ""]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const body = await response.body();
    expect(body.subarray(0, 8).toString("hex"), path).toBe("89504e470d0a1a0a");
  }
});
