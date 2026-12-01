import { readFileSync } from "node:fs";
import { basename } from "node:path";

import { defineConfig, type Plugin } from "vitest/config";

/** A static PNG import, as Next resolves one: `{ src, width, height }`
 *  (`StaticImageData`). Vite alone resolves it to a bare URL string, so a
 *  component reading `.src` would render `undefined` under test. The size is
 *  read from the file's IHDR chunk, so tests see the real dimensions.
 *  `scoutlens-jtt.25`: the StatsBomb logo is the first image the site imports. */
const nextStaticImage: Plugin = {
  name: "scoutlens:next-static-image",
  enforce: "pre",
  load(id) {
    const path = id.split("?", 1)[0];
    if (!path.endsWith(".png")) {
      return null;
    }
    const header = readFileSync(path).subarray(16, 24);
    const image = {
      src: `/_next/static/media/${basename(path)}`,
      width: header.readUInt32BE(0),
      height: header.readUInt32BE(4),
    };
    return `export default ${JSON.stringify(image)};`;
  },
};

export default defineConfig({
  plugins: [nextStaticImage],
  resolve: {
    alias: {
      "@": new URL("./src", import.meta.url).pathname,
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    reporters: ["default"],
  },
});
