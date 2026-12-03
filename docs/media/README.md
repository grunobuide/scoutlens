# Media

Captured from the **deployed site**, not a dev server, by
`web/scripts/capture-media.mjs`:

```bash
cd web && node scripts/capture-media.mjs            # live production
cd web && node scripts/capture-media.mjs http://127.0.0.1:4173/   # a local build
```

Capturing from production is deliberate. The release audit already found one
claim — asset cache headers — where the local server and the real host disagreed,
and media is exactly the kind of artifact that quietly documents a version nobody
ships.

Deterministic by construction: fixed viewports, one named profile
(`wy-8287-c-795`), reduced motion, and a wait for the network to settle. Re-runs
differ only when the site does.

The captioned video beside the stills has its own script and provenance; see
[Walkthrough](#walkthrough).

## Provenance of the stills

| | |
|---|---|
| Source commit | `dfcdd51504d823ea15e5127a793f65d0bc57ee3c` — read from the served page, not inferred (`scoutlens-uze.20`) |
| Deployed by | `deploy` run [46992547393](https://github.com/grunobuide/scoutlens/actions/runs/46992547393), 2026-12-02, smoke 11/11 |
| Captured from | <https://grunobuide.github.io/scoutlens/>, 2026-12-03 (`scoutlens-jtt.27`) |
| Command | `node scripts/capture-media.mjs` (production is the default) |
| Profile | `wy-8287-c-795` (L. Modrić, Spanish first division, 2017/18) |
| Desktop | 1280×900 at `deviceScaleFactor: 2`; the retrieval shot uses 1280×1000 |
| Mobile | Playwright's `iPhone 13` device profile |

```
76767214726ff93b30731d826eeae29b1d67b5d48c324bd88ec7d78b25bbfd45  lab-desktop.png
3dc33aa41a23550618e8f9a3cb74f0948571d1dd1b50a542d5971bab3e8126ce  lab-evidence-desktop.png
0d56cbb980925f274a04784ff331293b8d16515a0056c7b46f08e7a5c20d0772  lab-retrieval-desktop.png
c91e96b31e4eceeca503f386152987f02a41c26f95b29b8d6024629176ec86b4  science-desktop.png
a7515b5995a3aeb6059995794be33576aba858b4a2162b49be467717f2e3a98f  lab-mobile.png
```

**All five changed in this capture, and a second run reproduced them.** The
redesign (`scoutlens-rdz.18`) restyled every frame, and the rename (`D079`)
changed the header that three of them show. Run twice against the same
deployment, the command wrote the same five digests both times, so the
determinism claim above is checked here, not only asserted.

Earlier captures checked it from the other side. On 2026-09-28 four of the five
came back byte-identical, because only `/science` had changed between the two
deployments. On 2026-10-06 (`scoutlens-jtt.24`) all five did, because none of
the stills frames the drawer, the neighbor cards' contributions or the
challenge's reveal, the three surfaces that changed then.

## Walkthrough

`lab-walkthrough.webm` is a 77-second captioned walkthrough of the explorer
(`/lab/`); `lab-walkthrough.vtt` is its caption track (`scoutlens-jtt.20`). Both are
written by `web/scripts/capture-demo.mjs`, from the deployed site:

```bash
cd web && node scripts/capture-demo.mjs            # live production
cd web && node scripts/capture-demo.mjs http://127.0.0.1:4173/   # a local build
```

It needs the Chromium and the ffmpeg build Playwright installs together
(`pnpm exec playwright install chromium`). `FFMPEG=<path>` selects another
ffmpeg, which encodes the same frames but not necessarily the same bytes.

One profile, on one page: from the explorer's opening statement, through its identity
challenge, and on into the explorer below it. The cue identifiers in the caption
file are the scene names:

| Cue | Shows | On screen |
|---|---|---|
| `boundary` | caveat | The explorer's heading, the thesis and the boundary sentence under it (`D066`) |
| `question` | caveat | The identity challenge's question, and its not-proof-of-style caveat |
| `query` | fingerprint | Period A's fingerprint, the name withheld |
| `reveal` | retrieval | The rank among eligible second-half profiles, beside the role-and-minutes control |
| `interval` | uncertainty | The 95% resampling interval on that rank |
| `contributions` | fingerprint | Per-measurement contributions under the learned weights |
| `replay` | retrieval, uncertainty | The stored replay: global, within role, and the context-only control |
| `map` | fingerprint | The period A/B map's header (32 features, 8 families) and its first family |
| `caveats` | caveat | The evidence boundaries |
| `neighbors` | neighbors, caveat | The first two of five nearest same-role profiles, under their boundary |
| `comparison` | neighbors | The top of one neighbor's evidence drawer |

The caption file is the transcript: plain text, reviewable in a diff, and not
burned into the pixels.

### How it is made, and what follows from that

**Assembled from screenshots, not screen-recorded.** Playwright's
`recordVideo` captures at CSS resolution whatever `deviceScaleFactor` says; a
first attempt came back as an 800×540 picture padded with grey to 1600×1080.
Every frame here is instead a 2× screenshot of the real page, in the state a
real click or scroll left it, encoded to VP8 by the ffmpeg build Playwright
ships.

**The pacing is the script's, not the site's.** Holds and scrolls are counted
in frames at 25 fps. The video shows what each state looks like, not how long
the site takes to reach it; load time is not represented at all.

**A caption cannot drift onto the wrong screen.** The caption file is written
by the same scene table that drives the capture. Before a cue starts, every
string its scene names must have a visible occurrence fully inside the frame,
or the run fails and writes nothing. Every figure a caption writes in digits
must appear, as a whole token, in a string its own scene asserts is on screen —
the video is illustration, never the source of a number — and no caption asks
for more than three words a second.

**Legible at embed size, by construction.** The page is laid out at 800×540 CSS
pixels and captured at 2×, 1600×1080. Embedded 800 pixels wide, every CSS pixel
shows at its own size — text looks exactly as large as in an 800-pixel-wide
browser window — from a source sharp enough for a 2× screen. The smallest text
any scene asserts renders at 10.9 px there, and the script refuses anything
under 10 px. A wider embed only enlarges it.

### Provenance

| | |
|---|---|
| Source commit | `dfcdd51504d823ea15e5127a793f65d0bc57ee3c` — read from the served page by the script, and written into the caption file's header |
| Deployed by | `deploy` run [46992547393](https://github.com/grunobuide/scoutlens/actions/runs/46992547393), 2026-12-02, smoke 11/11 |
| Captured from | <https://grunobuide.github.io/scoutlens/>, 2026-12-03 (`scoutlens-jtt.27`; first captured from `a79868f` on 2026-10-05, then from `50c721f` on 2026-10-06 by `scoutlens-jtt.24`) |
| Command | `node scripts/capture-demo.mjs` |
| Profile | `wy-8287-c-795` (L. Modrić, Spanish first division, 2017/18) |
| Frame | 800×540 CSS px at `deviceScaleFactor: 2` = 1600×1080, 25 fps, VP8 in WebM, no audio |
| Length | 76.60 s probed back from the encoded file, not taken from the plan; 1,915 frames as written to the encoder |
| Browser | Chromium 151.0.7922.34 (`@playwright/test` 1.62.0), Windows 11 |
| Encoder | ffmpeg `n7.0.1-playwright-build-1011`, single-threaded, bit-exact, input metadata dropped |
| Size | 3.8 MiB |

```
a0f2589e8b97be84c1bfacdc1d518c5d35dac8b605a2ab1adeefa7c4a12d84ec  lab-walkthrough.webm
218e51a40b6627a56e665d9e9f3b786080ae9d3f8578aefb301dfe74a24ea23e  lab-walkthrough.vtt
```

**The video is byte-identical across runs — on the same toolchain.** Every pair
of captures made by the same version of the script against one deployment, on
this machine, produced the same `lab-walkthrough.webm` down to the digest: for
each of the three versions tried while the script was written, and again for
this re-capture, whose two runs both produced the digests above. The bytes depend on more than the site:
another OS, Chromium build or ffmpeg build rasterises or encodes the same page
differently, as this repository's separate Windows and Linux visual baselines
already show for the stills. The caption file also changes on every deploy,
because its header names the deployed commit.

So a re-capture on the same toolchain against an unchanged site stores nothing
new in git; a site change, or a capture on a different toolchain, adds a blob of
about this size.

**Why it is in the repository and not a release asset.** It is 3.8 MiB. The
bead allowed a release asset if size forbade a commit; nothing did, and keeping
the video next to its caption file keeps the pair reviewable in one place. If
re-captures ever push this directory's history past roughly 15 MiB, move the
video to a release asset and keep the caption file here.

**This re-capture reaches that line.** With three walkthroughs and every version
of the stills, the blobs ever committed under `docs/media/` now total 15.0 MiB
(2026-12-03). The next re-capture moves the video to a release asset rather
than committing a fourth one.

### Embedding

```html
<video controls preload="metadata" width="800" src="lab-walkthrough.webm">
  <track kind="captions" src="lab-walkthrough.vtt" srclang="en" label="English" default>
</video>
```

GitHub does not play a video committed to the repository tree, so on GitHub it
is a link; it plays where it is embedded with the track beside it. WebM with VP8
is the only container and codec the bundled ffmpeg writes. An embed that must
reach a browser without WebM support needs a transcode, and that copy is then no
longer the one these digests describe.

### One thing in frame that is a known defect

- The `caveats` frame holds the published caveat "cosine retrieval uses globally
  standardized values" for the same weighted retrieval. It lives in the pinned
  payload rather than the page, so rewording it is a re-publication decision:
  `D063` keeps it for this dataset only and makes the next re-export reword it
  (`scoutlens-jtt.23`).

Two more were in frame in the first capture and were fixed by the second, which
is why it was re-captured: the `comparison` drawer called the weighted score a
cosine and printed unweighted audit numbers under it (`scoutlens-uze.25`,
`D062`) and now reads "Where the similarity score comes from" with rows that add
up to the score; the `reveal` frame printed the candidate count as 1257
(`scoutlens-9a3.17`) and now prints 1,257, as the `replay` frame does.

The video records the site as deployed. When the remaining defect is fixed and
deployed, re-run the command; the digests above will change, and that is
expected.

## Alt text

Copy these when embedding. Each describes what is *shown*, not what it means —
alt text that editorialises leaves a screen-reader user with less than a sighted
reader, not more.

### `lab-desktop.png`

> The explorer at desktop width. The header shows a circular `PF` monogram
> beside the wordmark "Player Fingerprints", with the descriptor "A case study
> in evaluation" under it, and navigation links Overview, Explorer, How it works
> and Case study. A badge row reads "Historical reproducible benchmark",
> "Wyscout / Pappalardo", "2017/18", "5 domestic competitions: England, France,
> Germany, Italy, Spain", "players with at least 450 minutes in each half",
> "CC BY 4.0", "aggregates only, no raw rows" and the dataset version
> `wyscout-2017-18-v2-332766e3a822`. Above the heading, an eyebrow reads
> "Interactive evidence surface"; the heading says "Compare one player with
> himself." A lede and the thesis follow, then, in bold beside a rule: "This is
> evidence of individual signal — not proof of playing style, not a
> recommendation, and not a prediction." The top of a "Supported claim" card
> is cut off at the bottom edge.

### `lab-evidence-desktop.png`

> The selected profile panel for L. Modrić, Midfielder, Spanish first division,
> 2017/18, on a dark band headed "Selected player × competition", with a "Share
> this profile" button. Below it, two chronological periods: Period A, 18 Aug
> 2017 to 19 Jan 2018, 1,140 minutes across 14 matches at Real Madrid; Period B,
> 20 Jan 2018 to 20 May 2018, 835 minutes across 12 matches at Real Madrid.
> Above the panel, the last rows of a searchable catalogue of player cards —
> A. Blin, A. Candreva, A. Caracciolo, A. Carrillo, A. Cerci, A. Christensen —
> each with role, competition and team, and a "Show 18 more" button.

### `lab-retrieval-desktop.png`

> The selected profile panel for L. Modrić above the stored experiment replay,
> headed "Identity retrieval, one query at a time", using representation
> `combined_scaler_diagonal_v1`. Period A is the query. Three result cards
> compare it. Global, all eligible profiles: rank 1 of 1,257, reciprocal rank
> 1.0000, similarity score 0.9069. Within role, only midfielder profiles: rank 1
> of 450, same reciprocal rank and score. Role and minutes baseline, a
> context-only control: rank 249 of 1,257, reciprocal rank 0.0040, similarity
> score not used. Each card reports uncertainty from 500 valid resamples with a
> median rank and a rank interval.

### `science-desktop.png`

> The "How it works" page at desktop width, with the same header and the same
> badge row. The heading reads "The science is the sequence, not one headline
> number." The lede says the question and split were frozen first, and that
> each harder test then narrowed the interpretation. Below it, a paragraph opens
> "Player Fingerprints asks one question: can a player's statistical profile
> identify them?", and the thesis sits at the bottom edge.

### `lab-mobile.png`

> The explorer on a phone-width viewport. The `PF` monogram sits beside the
> "Player Fingerprints" wordmark and its descriptor, and the four navigation
> links wrap onto two rows below them. The badge row wraps over six lines. The
> eyebrow, the heading "Compare one player with himself." and the start of the
> lede follow in a single column.

## What is not here

**No narration and no GIF.** The walkthrough carries its explanation in the
caption track; there is no voice track, and a GIF of the same length would be
larger and could not carry captions as text.

**No measure of speed.** The walkthrough is paced by its script; see
[How it is made](#how-it-is-made-and-what-follows-from-that).

Until `scoutlens-jtt.20`, this section recorded the walkthrough itself as an
open gap: `scoutlens-jtt.7.3` AC3 asked for 60–90 seconds of captioned media
showing fingerprint, retrieval, neighbours, uncertainty and caveats, and closed
without it rather than presenting the stills as a substitute.

## One name here is not the brand

The provenance note rendered on every route still reads "ScoutLens publishes
attributed player-period aggregates only…". It comes from a content-addressed
artifact whose digest is pinned and already published, so it is not a stale
wordmark and is not being renamed. See
[`../public-identity-contract.md`](../public-identity-contract.md) §5.
