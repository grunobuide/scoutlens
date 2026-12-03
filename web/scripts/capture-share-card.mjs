// Capture the link-preview card and the site icon from the deployed site.
//
//   node scripts/capture-share-card.mjs [baseUrl] [--out <dir>]
//
// Writes, by default into `src/app/` where Next's metadata file conventions
// pick them up:
//
//   opengraph-image.png      1200x627, the card a link preview shows
//   opengraph-image.alt.txt  its alt text
//   icon.png                 180x180, the header's monogram
//
// The card is the landing page itself, narrowed to what a preview can hold:
// the wordmark, the question, the boundary sentence under it, and the one real
// example with the note on why it was chosen. Nothing on it is typed here.
// Every word and number is the deployed page's own, rendered by the site's own
// styles, and the alt text is read from the same elements, so neither can drift
// from the site the way a hand-made image would. A re-capture is how they
// follow a change.
//
// The boundary sentence stays beside the question on purpose: the public
// narrative (§2) requires it in the same reading context wherever the project
// is summed up in one line, Open Graph included. The example keeps its
// selection note for the same reason: rank 1 is one chosen player, not the
// typical result.
//
// Same posture as `capture-media.mjs`: production by default, a fixed
// viewport, reduced motion, and a wait for the network to settle, so a re-run
// against an unchanged site writes the same bytes.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { chromium } from "@playwright/test";

const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const OUT = path.resolve(outIndex === -1 ? path.join(process.cwd(), "src", "app") : args.splice(outIndex, 2)[1]);
const BASE = args[0] ?? "https://grunobuide.github.io/scoutlens/";

// The size LinkedIn, and most other link previews, show without cropping.
const CARD = { width: 1200, height: 627 };
// An integer scale keeps the monogram's letters crisp. Playwright rounds a clip
// to whole CSS pixels, so ICON_SIZE / ICON_SCALE must be a whole number: 36 CSS
// pixels at 5x, the 180-pixel size touch icons use.
const ICON_SIZE = 180;
const ICON_SCALE = 5;

// Everything on the landing except these is hidden, not removed, so the kept
// elements stay in the page's own layout and keep its styles.
const KEEP = [".site-brand", ".hero h1", ".hero__boundary", ".proof-card"];
// Inside the example, the glossary disclosure is an interaction, not content a
// still image can offer.
const HIDE_INSIDE_KEPT = [".proof-card .quantity-glossary"];

const words = (value) => value.replace(/\s+/g, " ").trim();

async function captureCard(browser) {
  const page = await browser.newPage({ viewport: CARD, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(
    ({ keep, hideInside }) => {
      const kept = keep.map((selector) => {
        const element = document.querySelector(selector);
        if (element === null) throw new Error(`the landing has no ${selector}`);
        return element;
      });
      for (const element of document.body.querySelectorAll("*")) {
        const insideKept = kept.some((k) => k === element || k.contains(element));
        const holdsKept = kept.some((k) => element.contains(k));
        if (!insideKept && !holdsKept) element.style.display = "none";
      }
      for (const selector of hideInside) {
        for (const element of document.querySelectorAll(selector)) element.style.display = "none";
      }
      document.querySelector(".site-header").style.borderBottom = "0";
      const hero = document.querySelector(".hero");
      hero.style.paddingBlock = "8px 0";
      hero.style.alignItems = "center";
      window.scrollTo(0, 0);
    },
    { keep: KEEP, hideInside: HIDE_INSIDE_KEPT },
  );

  // Fail rather than publish a card whose content does not fit the frame.
  for (const selector of KEEP) {
    const box = await page.locator(selector).first().boundingBox();
    if (box === null || box.x < 0 || box.y < 0 || box.x + box.width > CARD.width || box.y + box.height > CARD.height) {
      throw new Error(`${selector} is not fully inside the ${CARD.width}x${CARD.height} card: ${JSON.stringify(box)}`);
    }
  }

  await page.screenshot({ path: path.join(OUT, "opengraph-image.png") });

  // The alt text is read from the elements the card shows, part by part, so it
  // says what is on the image in sentences rather than in layout order.
  const read = async (selector) => words(await page.locator(selector).first().innerText());
  const ranks = [];
  for (const rank of await page.locator(".proof-card__rank").all()) {
    ranks.push(`${words(await rank.locator("dt").innerText())}: ${words(await rank.locator("dd").innerText())}.`);
  }
  const alt = [
    `${await read(".wordmark span:not([aria-hidden])")}, ${(await read(".site-brand__descriptor")).toLowerCase()}.`,
    await read(".hero h1"),
    await read(".hero__boundary"),
    `Beside it, ${(await read(".proof-card__eyebrow")).toLowerCase()}: ${await read(".proof-card__name")},`,
    `${(await read(".proof-card__context")).replaceAll(" · ", ", ")}.`,
    ...ranks,
    await read(".proof-card__reason"),
  ].join(" ");
  await page.close();
  await writeFile(path.join(OUT, "opengraph-image.alt.txt"), `${alt}\n`);
  return alt;
}

async function captureIcon(browser) {
  // The page background is cleared, so the corners around the disc are
  // transparent.
  const page = await browser.newPage({ viewport: CARD, deviceScaleFactor: ICON_SCALE });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
  });
  const box = await page.locator(".wordmark__mark").first().boundingBox();
  if (box === null) throw new Error("the header has no monogram");
  const side = ICON_SIZE / ICON_SCALE;
  if (box.width > side || box.height > side) {
    throw new Error(`the monogram (${box.width}x${box.height} CSS px) no longer fits a ${side} px icon`);
  }
  await page.screenshot({
    path: path.join(OUT, "icon.png"),
    clip: {
      x: Math.round(box.x + box.width / 2 - side / 2),
      y: Math.round(box.y + box.height / 2 - side / 2),
      width: side,
      height: side,
    },
    omitBackground: true,
  });
  await page.close();
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch();
  try {
    const alt = await captureCard(browser);
    await captureIcon(browser);
    console.log(`wrote opengraph-image.png, opengraph-image.alt.txt and icon.png to ${OUT}`);
    console.log(`alt: ${alt}`);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
