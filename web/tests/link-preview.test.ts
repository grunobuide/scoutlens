import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { BOUNDARY, DISPLAY_NAME } from "@/content/narrative";

/**
 * `scoutlens-rdz.32` (D080). The link preview is a picture of the landing, not
 * a second piece of copy: `scripts/capture-share-card.mjs` captures the card
 * and writes its alt text from the deployed page. These tests are what notice
 * when the page has moved on and the card has not been re-captured.
 */

const APP = resolve("src", "app");

/** Width and height from a PNG's IHDR chunk, and whether it has alpha. */
async function png(name: string) {
  const bytes = await readFile(resolve(APP, name));
  expect(bytes.subarray(1, 4).toString("ascii"), `${name} is not a PNG`).toBe("PNG");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), alpha: bytes[25] === 6 };
}

describe("the link preview card", () => {
  it("is the 1200x627 size link previews show uncropped", async () => {
    expect(await png("opengraph-image.png")).toMatchObject({ width: 1200, height: 627 });
  });

  it("carries the boundary sentence beside the question, as narrative §2 requires", async () => {
    // The alt text is read from the same elements the card shows, so this is
    // a check on the image's content, not only on its description.
    const alt = await readFile(resolve(APP, "opengraph-image.alt.txt"), "utf8");
    expect(alt).toContain(BOUNDARY);
    expect(alt.startsWith(`${DISPLAY_NAME}, a case study in evaluation.`)).toBe(true);
  });

  it("shows the landing's current question, so a new h1 forces a re-capture", async () => {
    const [alt, hero] = await Promise.all([
      readFile(resolve(APP, "opengraph-image.alt.txt"), "utf8"),
      readFile(resolve("src", "components", "landing-hero.tsx"), "utf8"),
    ]);
    const template = hero.match(/<h1>\{`([^`]+)`\}<\/h1>/)?.[1];
    expect(template, "the landing h1 is no longer a template literal").toBeDefined();
    // `${featureCount}` is read at build time; the card shows its value.
    const question = new RegExp(template!.replace(/[?.]/g, "\\$&").replace(/\$\{\w+\}/g, "\\d+"));
    expect(alt).toMatch(question);
  });

  it("keeps the example's selection note: rank 1 is one chosen player, not the typical result", async () => {
    const alt = await readFile(resolve(APP, "opengraph-image.alt.txt"), "utf8");
    expect(alt).toContain("the choice is not based on retrieval rank or player quality");
  });
});

describe("the site icon", () => {
  it("is a square image with transparent corners", async () => {
    expect(await png("icon.png")).toEqual({ width: 180, height: 180, alpha: true });
  });
});

describe("the metadata that points at them", () => {
  it("uses the production origin alone, so the base path is not joined twice", async () => {
    const layout = await readFile(resolve(APP, "layout.tsx"), "utf8");
    expect(layout).toContain('metadataBase: new URL("https://grunobuide.github.io"),');
    expect(layout).toContain('siteName: "Player Fingerprints",');
    expect(layout).toContain('card: "summary_large_image",');
  });
});
