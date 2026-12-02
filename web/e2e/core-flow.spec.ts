import { expect, test } from "@playwright/test";

import {
  INTERACTION_BUDGET_MS,
  MESSI_PROFILE_KEY,
  expectNoPageOverflow,
  measureNextInteraction,
  waitForStablePage,
} from "./helpers";

test("complete selected-player flow works by keyboard at desktop and 360 px", async ({ page }, testInfo) => {
  await page.goto("/lab/");
  await waitForStablePage(page);

  const search = page.getByRole("searchbox", { name: "Search players" });
  const skipLink = page.getByRole("link", { name: "Skip to content" });
  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeInViewport();
  await expect(skipLink).toHaveCSS("outline-width", "3px");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Player Fingerprints home" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Overview" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Explorer", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "How it works" })).toBeFocused();
  await page.keyboard.press("Tab");
  // `scoutlens-rdz.13` (D075): the nav's fourth item.
  await expect(page.getByRole("link", { name: "Case study" })).toBeFocused();
  await page.keyboard.press("Tab");
  // `scoutlens-9a3.18`: the intro states the supported claim and links to the
  // claims it does not support, before the challenge begins.
  await expect(page.getByRole("link", { name: "Where the evidence stops →" })).toBeFocused();
  await page.keyboard.press("Tab");
  // The identity challenge panel sits above the Lab explorer and its CTA is the
  // first focusable element in it (identity-challenge-contract.md section 6.1:
  // "CTA button is the first focusable element in the challenge panel. Tab
  // moves to the next section (Lab explorer)"). Inserted by scoutlens-9a3.6.2;
  // every assertion below it is unchanged and still runs.
  await expect(page.getByRole("button", { name: "See the fingerprint" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(search).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("combobox", { name: "Role" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("combobox", { name: "Competition" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("combobox", { name: "Team context" })).toBeFocused();

  await search.focus();
  await search.fill("L. Messi");
  const result = page.getByRole("button", { name: /L\. Messi/ }).first();
  await result.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`player=${MESSI_PROFILE_KEY}`));
  await expect(page.locator(".selected-profile__header h2")).toHaveText("L. Messi");

  await page.reload();
  await waitForStablePage(page);
  await expect(page.locator(".selected-profile__header h2")).toHaveText("L. Messi");
  await expect(page.locator("[data-retrieval-scope]")).toHaveCount(3);
  await expect(page.locator("[data-neighbor-rank]")).toHaveCount(5);
  await expect(page.getByText("Stability pending", { exact: false }).first()).not.toBeVisible();
  await expect(page.getByText("Available from 500 valid resamples", { exact: false }).first()).toBeVisible();

  const globalToggle = page.getByRole("radio", { name: "Global" });
  const interaction = await measureNextInteraction(page, async () => {
    await globalToggle.focus();
    await page.keyboard.press("Space");
  });
  expect(interaction.durationMs).toBeLessThanOrEqual(INTERACTION_BUDGET_MS);
  const reading = interaction.belowThreshold ? `< ${interaction.durationMs}` : `${interaction.durationMs}`;
  console.log(`[${testInfo.project.name}] synthetic interaction duration: ${reading} ms`);
  await expect(globalToggle).toBeChecked();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("radio", { name: "Within role" })).toBeChecked();
  await expect(page.locator(".selected-profile__header h2")).toHaveText("L. Messi");
  await page.keyboard.press("ArrowRight");
  await expect(globalToggle).toBeChecked();

  const neighborTrigger = page.locator('[data-neighbor-rank="1"] button');
  const selectedUrl = page.url();
  await neighborTrigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(page.locator("[data-feature-contribution]")).toHaveCount(32);
  await expect(page.locator("[data-family-contribution]")).toHaveCount(8);
  const closeComparison = page.getByRole("button", { name: "Close comparison" });
  const contributionTable = page.getByRole("region", {
    name: "Scrollable feature contribution table",
  });
  const scienceLink = page.getByRole("link", {
    name: "Inspect the retrieval method and aggregate evidence →",
  });
  // `scoutlens-9a3.19`: the drawer explains its own numbers, so its "What these
  // numbers mean" disclosure is one more stop between the table and the link.
  // Closed, its source links are not reachable; the trap still wraps.
  const glossary = dialog.locator("[data-quantity-glossary] > summary");
  await expect(closeComparison).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(contributionTable).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(glossary).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(scienceLink).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(closeComparison).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(scienceLink).toBeFocused();
  expect(page.url()).toBe(selectedUrl);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(neighborTrigger).toBeFocused();
  expect(page.url()).toBe(selectedUrl);

  await search.fill("profile-that-does-not-exist");
  await expect(page.getByRole("status")).toContainText("0 profiles found");
  await expect(page.getByRole("heading", { name: "No profiles match all active filters" })).toBeVisible();
  await page.getByRole("button", { name: "Reset all filters" }).click();
  await expect(page.getByRole("status")).toContainText("1,257 profiles found");
  await expectNoPageOverflow(page);
});

test("selection updates the URL without adding a horizontal page scrollbar", async ({ page }) => {
  await page.goto("/lab/");
  await page.getByRole("searchbox", { name: "Search players" }).fill("L. Messi");
  await page.getByRole("button", { name: /L\. Messi/ }).first().click();
  await expect(page).toHaveURL(new RegExp(`player=${MESSI_PROFILE_KEY}`));
  await expectNoPageOverflow(page);
});
