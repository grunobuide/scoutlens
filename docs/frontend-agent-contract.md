# Frontend agent contract

Frozen by `scoutlens-uze.2` on 2026-08-04. Decision record: `D033` in
[`decisions-log.md`](decisions-log.md).

This contract lets a specialist frontend agent pick one ready bead and execute
it end to end without authority over scientific semantics, published data or
release thresholds. It is binding for any agent or human executing a child of
`scoutlens-uze`, and it is subordinate to a current instruction from the user or
the repository's `AGENTS.md` / `CLAUDE.md`.

If this contract and a bead disagree, the bead loses and the executor stops.

---

## 1. File ownership

Three levels. **Allowed** = edit freely within the bead's stated scope.
**Conditional** = edit only when the bead names the exact file and the named
reviewer has approved. **Denied** = never edit in a frontend bead; crossing the
line stops the task.

| Path | Level | Reviewer / owning workstream | Notes |
|---|---|---|---|
| `web/src/app/layout.tsx` | Allowed | — | Shell markup and metadata. Font pinning is Conditional (payload budget). |
| `web/src/app/opengraph-image.png`, `opengraph-image.alt.txt`, `icon.png` | **Conditional** | Bead author | The link preview card, its alt text and the site icon (`D080`). Written only by `web/scripts/capture-share-card.mjs` from the deployed site, never drawn or edited by hand. Re-capture in the pull request after a deploy that changes the landing hero or the header; `web/tests/link-preview.test.ts` fails when the h1 or the boundary sentence no longer matches. |
| `web/src/app/page.tsx` | Allowed | — | Landing composition. Copy strings are **Conditional** — see §2. |
| `web/src/app/science/page.tsx` | Allowed | — | Same. |
| `web/src/app/lab/page.tsx` | Allowed | — | Server component. Its data loading is Conditional. |
| `web/src/app/case-study/page.tsx` | Allowed | — | Route composition. Copy strings are **Conditional**, as in `page.tsx`. Prose comes from `docs/case-study.md`; every number comes from the showcase artifacts through `requireMetric`, never copied from the document. Created by `scoutlens-rdz.13` (`D075`). |
| `web/src/app/globals.css` and the layer files in §4 | Allowed | — | One layer file per bead; see §3. |
| `web/src/components/site-header.tsx`, `site-footer.tsx` | Allowed | — | Presentation only. |
| `web/src/components/research-story.tsx` | Allowed | — | Presentation only. Metric ids, claim text and caveat text are Denied. |
| `web/src/components/lab-explorer.tsx` | Allowed | — | Presentation and local UI state only. Denied: anything that changes a rank, cosine, percentile, z-score, support or uncertainty **value**, or the order the artifact supplies. |
| `web/src/components/neighbor-comparison-drawer.tsx` | Allowed | — | Same. |
| `web/src/components/data-provenance.tsx` | Allowed | — | Presentation only; every fact is the manifest's or the research summary's. Which facts the data-vintage chip states, and in what order, is **Conditional** on `scoutlens-9a3` (`D067`, `D069`). Added by `scoutlens-uze.30` (`D070`). |
| `web/src/components/identity-challenge-panel.tsx`, `identity-challenge-states.tsx` | Allowed | — | Presentation under `docs/identity-challenge-contract.md`. Its frozen copy (§12), state machine, URL rules (`D068`) and caveat bindings are **Denied** without a contract amendment. `D070`. |
| `web/src/components/quantity-glossary.tsx` | Allowed | — | Presentation of the explanation registry; the explanation text itself lives in `web/src/content/evidence-explanations.ts`. `D070`. |
| `web/src/components/thesis-statement.tsx` | Allowed | — | Renders `THESIS` and `BOUNDARY` adjacent. Changing either sentence or separating them is **Denied** (`D066`). `D070`. |
| `web/src/components/landing-hero.tsx` | Allowed | — | The landing hero, `LandingHero`. Copy strings are **Conditional**, as in `page.tsx`: the h1 and the line naming both halves of the season are `D075`'s, and `ThesisStatement` follows that line. CTA labels and order are the narrative's §6.3. The proof card's ranks come from the showcase loaders; their values and rounding are not this file's to change. Created by `scoutlens-rdz.8` (`D075`). |
| `web/src/components/rank-format.ts` | **Conditional** | `scoutlens-jtt` | Display rounding of resampled ranks (`D046`). Changing precision is a scientific-invariant change. `D070`. |
| `web/e2e/**` | Allowed | — | New specs and helpers. Deleting or skipping an existing assertion is Conditional. |
| `web/tests/**` | Allowed | — | Unit tests for presentation logic. |
| `web/e2e/__screenshots__/**` | **Conditional** | Bead author | Only under the snapshot policy in §5. |
| `web/src/content/**` | **Conditional** | `scoutlens-9a3` (narrative) | Formatting and typing helpers only, and only when the bead names the file. Changing what a number means, its unit, its rounding or its label is Denied. Narrative-owned text lives here: `narrative.ts` (thesis and boundary, `D066`), `provenance.ts` (provider names and the chip's wording, `D067`/`D069`), `evidence-explanations.ts` (every metric and quantity explanation). |
| `web/package.json`, `pnpm-lock.yaml`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts` | **Conditional** | Bead author | A new dependency requires the bead to state weight and the rejected alternative. |
| `web/quality-budgets.json`, `lighthouserc.json` | **Conditional** | `scoutlens-uze` | Values may only move **down** (stricter). Loosening a threshold is Denied. |
| `web/scripts/**` | **Conditional** | `scoutlens-uze` | Release fixture and budget tooling. `scoutlens-uze.8` is a named exception. So are, for `check-static-output.mjs` only (`D075`): `scoutlens-rdz.8` for the landing h1's expectation, in the pull request that changes the h1, and `scoutlens-rdz.13` and `scoutlens-rdz.15` for `/case-study/` in the route list and its expectations. `capture-share-card.mjs` belongs to the link preview (`D080`, `scoutlens-rdz.32`). |
| `web/src/contracts/showcase-repository.ts` | **Conditional** | `scoutlens-jtt` | Fetch/validation boundary. Fail-closed behaviour may not be weakened. |
| `web/src/contracts/generated/**` | **Denied** | — | Generated. Regenerate via `pnpm contracts:generate`, never hand-edit. |
| `src/scoutlens/**` | **Denied** | `scoutlens-jtt` | Python pipeline. |
| `config/**`, `configs/**`, `schemas/**` | **Denied** | `scoutlens-jtt` | Frozen experiment configuration. |
| `web/src/assets/attribution/**` | **Conditional** | `scoutlens-jtt` | Provider marks a data licence requires, stored exactly as the provider supplies them. A frontend bead may place one, never redraw, recolour or crop it. Added by `scoutlens-jtt.25` (`D078`). |
| `public/showcase/**`, `web/public/showcase/**` | **Denied** | `scoutlens-jtt` | Published artifacts. Generated by `pnpm assets:sync`. |
| `artifacts/**`, `data/**` | **Denied** | `scoutlens-jtt` | Research outputs. |
| `docs/*.md` research reports | **Denied** | `scoutlens-jtt` | Frozen science. New frontend evidence documents are Allowed. |
| `.beads/**` | **Denied** as a hand edit | — | Change issues through `bd`, never by editing the JSONL. |
| `pyproject.toml`, `uv.lock`, `.github/**` | **Denied** | — | Outside the frontend surface. |

Anything not listed is Denied by default. "It is visually motivated" is never a
reason to cross a line.

### Scientific invariants

A frontend bead may change **how** a value is presented. It may never change:

- any metric, rank, cosine, percentile, z-score, support count or uncertainty
  value, or its unit, rounding or precision;
- a metric id, feature id, evidence id, caveat code or claim string;
- the ordering the artifact supplies (retrieval rank, neighbor rank, feature
  family order);
- which caveats are rendered, or the conditions under which one is shown;
- the fail-closed behaviour of checksum, schema or manifest validation;
- the dataset version pin.

Removing a caveat to make a layout fit is a stop condition, not a trade-off.

---

## 2. Three boundary scenarios, resolved

These are the cases that would otherwise be argued case by case.

**A. Presentation-only component markup — proceed.**
Changing an element, adding a wrapper, reordering DOM, adding an ARIA attribute
or splitting a component is Allowed, provided the rendered text, the values, the
number of caveats and the semantic reading order are unchanged. Reading order
must change in the **DOM**, never via CSS `order` alone, so assistive technology
and visual order stay in agreement. Evidence: a DOM-text diff showing only
structural changes.

**B. Evidence-loading or content change — stop and escalate.**
Any edit under `web/src/content/**` or to `showcase-repository.ts` that changes
what is loaded, when it is validated, or what a value means requires the bead to
name the file and the reviewer to have approved before work starts. A pure
formatting helper (for example, adding `tabular-nums`-friendly formatting that
does not alter the produced string) is Conditional, not Allowed — the bead must
still name it.

**C. Generated contract or artifact change — always blocks frontend execution.**
If the work needs a new field in `web/src/contracts/generated/showcase.ts`, a new
artifact file, or a change to a schema, the frontend bead **stops**. Record a
dependency on the owning `scoutlens-jtt` bead and hand back. This is never
bundled into a frontend PR, and it is never worked around by casting, optional
chaining over a missing field, or a local type widening.

---

## 3. Delivery protocol

1. **One bead, one branch, one PR.** Branch from the current integration branch,
   named for the bead id. The PR body links the bead and lists nothing else.
2. **No concurrent edits to the same layer.** Before claiming, check that no
   other bead is `in_progress` against the same route or the same CSS layer file
   from §4. If there is, take a different bead. `scoutlens-uze.4` (shell,
   landing, science) and `scoutlens-uze.5` (lab) are explicitly parallelisable
   because their layer sets are disjoint.
3. **Preserve an unrelated dirty worktree.** Stage only the files the bead owns.
   Never `git add -A`, never `git checkout --` a file you did not change, never
   stash someone else's work. If an unrelated modification is present, say so in
   the handoff and leave it alone.
4. **Never commit, push, or run `bd dolt push` without current authority.** The
   default is conservative: report the proposed commands and stop. Authority
   from one session does not carry to the next.
5. **Run the gates the bead names**, at minimum `pnpm lint`, `pnpm typecheck`,
   `pnpm test` and `pnpm build`. Quote the actual output; "tests pass" without a
   command and a result is not evidence.
6. **Fail closed on scope.** If the fix needs a Denied file, stop with partial
   work rather than widening the diff.

---

## 4. CSS target map

Frozen selection for `scoutlens-uze.3`. Today `web/src/app/globals.css` is 2,654
lines and 400 top-level rules with no section markers, and ownership interleaves
throughout the file — so the extraction must be **selector-driven, not
line-range-driven**.

### 4.1 Files and cascade order

Imported in exactly this order from `web/src/app/globals.css`, which becomes an
import manifest and nothing else:

Counts are exact rule blocks, measured 2026-08-04; they sum to the 400 blocks in
the current file (378 kept + 22 deleted per §4.4).

| # | File | Blocks | Owns |
|---|---|---|---|
| 1 | `styles/tokens.css` | 2 | `:root` custom properties, **and** the `--shell` override inside `@media (max-width: 48rem)` (line 2447). Both, in that order — a token override is a token, not a layout rule. |
| 2 | `styles/base.css` | 13 | `*`, `html`, `body`, `a`, `p`, `h1`–`h3`, the shared `:focus-visible` ring, `.sr-only`, `@keyframes lab-skeleton-pulse`, the `prefers-reduced-motion` `html` rule |
| 3 | `styles/primitives.css` | 22 | `.shell`, `.eyebrow`, `.lede`, `.actions`, `.button*`, `.button-row`, `.text-button`, `.page-shell`, `.page-intro*`, `.section-heading*`, `.section-intro` |
| 4 | `styles/shell.css` | 17 | `.skip-link`, `.site-header*`, `.wordmark*`, `.site-nav*`, `.site-footer*` |
| 5 | `styles/research-story.css` | 79 | Everything rendered by `research-story.tsx`: `.claims-matrix*`, `.experiment-*`, `.metric-*` (live variants), `.evidence-links`, `.caveat*`, `.fingerprint-{section,card,legend,plot,row,track,mark,context,footnote}`, `.period-dot*`, `.provenance*`, `.source-*`, `.claim*` |
| 6 | `styles/landing.css` | 21 | `.hero*`, `.proof-band`, `.replication-section`, `.initial-boundaries`, `.signal-*`, `.landing-*` |
| 7 | `styles/science.css` | 18 | `.science-*`, `.frozen-question*`, `.split-definition*`, `.research-stage*`, `.research-step__marker` |
| 8 | `styles/lab.css` | 206 | Everything under `/lab`: selector and filters, profile and fingerprint, retrieval, neighbors and drawer, the 32-value table |
| 9 | `styles/case-study.css` | — | Everything only `/case-study/` renders. Owned by `scoutlens-rdz.13`, which creates it and imports it after `lab.css` (`D075`). Not part of the 2026-08-04 count. |

Rules added since this map was frozen, and where they live (`scoutlens-uze.30`,
`D070`): `research-story.css` holds `.data-vintage*` and `.provider-boundary*`,
rendered by `data-provenance.tsx` on every route. `lab.css` holds the identity
challenge (`.challenge-*`) and `.quantity-glossary`, which since
`scoutlens-9a3.25` also renders on `/` and `/science` - it stays in `lab.css`
because moving a rule between layers changes the cascade, and that is a bead of
its own. The thesis and boundary reuse each route's own classes.

`research-story.css` is deliberately **not** split into landing and science:
`research-story.tsx` is rendered by both routes, so a route-named file would give
two beads a claim on the same rules and break §3.2.

`lab.css` is deliberately **not** split further, even though it is the largest
file. A selector-driven split into selector / profile / neighbors would leave 11
selector lists spanning two or three of the new files — for example
`.lab-selector, .selected-profile, .lab-state` (line 1122),
`.retrieval-boundary, .neighbor-drawer__header` (line 2568) and the four-way
`48rem` group at line 2533. Splitting a selector list across files duplicates
declarations and reorders them, which is exactly what a zero-visual-change pass
must not do. The split also buys no concurrency: `scoutlens-uze.5` owns the whole
Lab, so no two beads compete for it. Revisit only if a second Lab bead is ever
created, and then split at those 11 seams deliberately.

`.research-step__marker` lives in `science.css`, not `primitives.css` — it is the
element in defect F-1 of [`frontend-qa-audit.md`](frontend-qa-audit.md), owned by
`scoutlens-uze.4`.

### 4.2 Rules the extraction must follow

1. **Intra-layer source order is preserved verbatim.** Rules move between files;
   they never reorder within a file.
2. **Media queries are distributed into their owning layer and placed at the end
   of that file**, `64rem` block before `48rem` block, matching the current file.
3. **No declaration is edited, added, removed or reformatted.** Not a shorthand
   expansion, not a colour notation change, not a reindent.
4. **No `@layer`, no `:where()`, no specificity rewriting.** Those change cascade
   semantics and are out of scope for a mechanical move.

### 4.3 Why the reorder is safe, and how to prove it

A per-owner split cannot preserve global source order, because ownership
interleaves. A reorder changes rendering only when two rules (a) can match the
same element, (b) declare the same property, and (c) have equal specificity, and
the split flips their relative order.

Static analysis over all 473 selectors under the order in §4.1 found **0 such
pairs** and **0 unassigned selectors** (`scoutlens-uze.2`, 2026-08-04). This is a
conservative static result, not a proof: it approximates "can match the same
element" by requiring compatible ancestor chains, and it does not model dynamic
class composition.

So `scoutlens-uze.3` must confirm it empirically, and that is its acceptance
evidence: for every route and every audited state, snapshot
`getComputedStyle()` for **every** element before the split and after it, and
require a byte-identical diff. A visual screenshot comparison is not sufficient —
a sub-pixel cascade change can pass a screenshot's pixel tolerance (then
`maxDiffPixelRatio: 0.03`; now `maxDiffPixels: 250`, `D072`).

### 4.4 Dead rules — delete, do not move

**22 fully dead rule blocks, 2,839 bytes (5.6% of the stylesheet)**, reference
classes that no component renders. `scoutlens-uze.3` deletes them rather than
carrying them into a layer file; deleting a rule that matches nothing is a
zero-visual-change operation and is in scope for the mechanical pass.

`.metric-grid`, `.metric-card`, `.metric-card__value`, `.metric-card h3`,
`.metric-card > p:last-child`, `.principle`, `.principle > p`, `.lab-frame`,
`.lab-frame__status`, `.status-dot`, `.step-list`, `.step-list li`,
`.boundary-note`, `.boundary-note h2`, `.boundary-note p`, `.research-arc`,
`.research-step`, `.research-step h2`, `.research-step p:last-child`, plus their
own entries in the two media blocks.

**Two traps — partially dead shared selector lists.** `.step-list span,
.research-step__marker` (line 419) is a shared list: only the `.step-list span`
half is dead, and `.research-step__marker` carries the live `/science` marker
styling that defect F-1 depends on. The `48rem` block at line 2488 groups
`.metric-grid, .step-list, .experiment-grid, .experiment-grid--three` — the two
`.experiment-grid` halves are live. Split these two rules and keep the live
halves in their owning layer (`science.css` and `research-story.css`
respectively); do not delete either wholesale.

`.experiment-card--signal`, `.experiment-card--warning`, `.caveat--critical`,
`.research-stage--warning`, `.lab-state--integrity` and
`.lab-state--incompatible-data` look unreferenced to a plain grep but are
composed at runtime through template literals. They are **live**. Any future dead
-CSS check must account for dynamic composition before deleting anything.

---

## 5. Snapshot policy

1. A baseline is updated only when the bead's diff is the cause. Regenerating
   because a snapshot is red is prohibited.
2. Every update ships an **enumerated intended-difference list**: one line per
   changed region, naming the component, the property that changed and why.
   "Layout updated" is not an entry.
3. Before/after images for each updated baseline go in the PR, at each viewport
   the baseline covers.
4. Unrelated regions of an updated snapshot must be unchanged. If they moved,
   the diff is larger than the bead.
5. The screenshot budget (`maxDiffPixels` in `playwright.config.ts`, an
   absolute pixel count since `scoutlens-uze.19`; `D072`), Lighthouse minimums
   and the budgets in `quality-budgets.json` may not be raised to make a run
   green. Masking a region to hide a diff is prohibited.
6. Platform baselines (`{projectName}-{platform}`) are reviewed independently.
   Updating `win32` does not authorise updating `linux` unseen.
7. **Both platforms move together, and CI enforces it** (`scoutlens-uze.11`).
   A pull request that changes a snapshot on one platform and not the other
   fails the *Visual baseline pair guard* step in `web-quality`, which names
   every missing counterpart. Regenerate the missing platform rather than
   deleting the guard: a baseline updated on one platform is stale on the other,
   and the stale side stays green locally, so nothing tells you until CI runs.

   **"The image CI uses" is now literal** (`scoutlens-uze.23`). The
   `web-quality` job runs inside `mcr.microsoft.com/playwright:v1.62.0-noble`,
   so a container regeneration and CI render identically — verified in CI at a
   budget of zero, and CI's run and its automatic retry produce byte-identical
   images.

   That was not always true, and the history matters if anyone proposes moving
   the job back out of the container. CI used to install a browser onto
   `ubuntu-latest` while this instruction pointed at the image, and the two font
   environments rendered the `combined_scaler_diagonal_v1` monospace chip
   differently — 497 pixels on `desktop-linux/retrieval-neighbors.png`, and
   nothing else in the suite (`scoutlens-uze.14`). A single element, not a
   spread. That divergence is what forced the visual budget wide enough to
   swallow it; removing it let the budget drop from 2,000 pixels to 250
   (`scoutlens-uze.24`). The image tag here and `@playwright/test` in
   `web/package.json` must therefore move together.

   Regenerate the Linux baselines in the image CI uses:

   ```bash
   docker run --rm -v "$PWD":/repo -w /repo/web      mcr.microsoft.com/playwright:v1.62.0-noble      npx playwright test --project=<project> <spec> --update-snapshots
   ```

   On Windows this needs `MSYS_NO_PATHCONV=1` before `docker` in Git Bash — and
   nothing in PowerShell, where `MSYS_NO_PATHCONV=1` is not a command and
   `$(pwd -W)` is a parse error; use `-v "${PWD}:/repo"` there.

   The host `node_modules` will not resolve inside the container, because
   pnpm's symlinks are Windows-style. The approach that has actually been used
   is to copy the tree into the container's own filesystem and install there:

   ```bash
   mkdir -p /work && cp -r /repo/web/. /work/
   rm -rf /work/node_modules /work/test-results
   cd /work && pnpm install --frozen-lockfile
   ```

   Copy the regenerated PNGs back to `/repo/web/e2e/__screenshots__/` at the
   end. Nothing else from `/work` should return.
8. **A genuinely platform-specific difference is an exception, not a bypass.**
   It requires a maintainer-applied `visual-platform-specific` label *and* a
   stated reason in the pull request body; either alone fails. The exception is
   available only on pull requests, so a push to `main` can never take it
   silently.
9. **When a Playwright run fails, CI keeps the evidence.** The `web-quality` job
   uploads `playwright-report` and `test-results` — actual images, diffs,
   traces and retained videos — as the `playwright-diagnostics` artifact, for 14
   days. Read the diff image before regenerating anything: a snapshot that is
   red for an unintended reason and one that is red for an intended reason look
   identical in the summary line.

---

## 6. Handoff template

Copy into the bead before starting. An unfilled field is a blocker, not a
formality.

````markdown
## Bead
<id> — <title>

## Outcome
<one sentence: what is true after this lands that is not true now>

## Allowed files
<explicit list; must be a subset of the Allowed column in §1>

## Forbidden files
<the Denied paths this bead comes closest to; state the stop condition>

## Reproduction
```bash
cd web && pnpm build
node scripts/serve-static.mjs --port 4173
```
<route + query, viewport, then the exact locator or console expression, with
expected vs observed>

## Viewport / state matrix
<the cells this bead must be correct in; use the frozen list in
docs/frontend-qa-audit.md §2 and name any cell that is out of scope>

## Acceptance commands
<exact commands whose output goes in the closure notes>

## Screenshots
<which routes/states/viewports, before and after>

## Scientific invariants
<the values, ids, orderings and caveats this bead must not change — see §1>

## Stop conditions
<what makes this bead stop rather than continue>

## Escalation
<the bead id to depend on, and the reviewer, if a boundary is hit>
````

---

## 7. Definition of Done

- Every acceptance criterion is mapped to evidence: a command and its output, a
  measured number, or a named screenshot. No criterion is closed on assertion.
- Gates run with their real output quoted. Deviations (environment, skipped
  gate) are stated, not omitted.
- `git status` is reported. Files the bead does not own are untouched and their
  presence is called out.
- Follow-up work is filed as beads, not left as TODOs.
- The handoff names what was **not** done and why.

---

## 8. Worked example — the `/science` marker defect

A dry run of §6 against defect F-1, showing the contract is sufficient without an
unstated decision. This is the real handoff for `scoutlens-uze.4`.

- **Bead** `scoutlens-uze.4` — Repair shared shell, landing and Science responsiveness.
- **Outcome** The `01 · question` marker no longer collides with the frozen-question heading at any width from 320 to 768 px.
- **Allowed files** `web/src/app/science/page.tsx`, `styles/science.css`, `styles/shell.css`, `styles/primitives.css`, `web/e2e/**`.
- **Forbidden** `web/src/content/**` — the marker string comes from `narrative[0].kind`; if the fix seems to need shorter text, stop and depend on `scoutlens-9a3.1`.
- **Reproduction** `/science/` at 360×800; compare `Range.getClientRects()` of `.frozen-question > .research-step__marker` against `#frozen-question-heading`. Expected `headingInkLeft >= markerInkRight`; observed 91 vs 96.2.
- **Matrix** 320, 360, 375, 640, 768 and 640×512. 769 px and above already pass at +50.8 px clearance and must not regress.
- **Acceptance commands** `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`.
- **Screenshots** `.frozen-question` at 320/360/768, before and after.
- **Invariants** The marker string, the heading, the four `split-definition` terms and the minutes/feature-count values are unchanged.
- **Stop conditions** The fix requires shortening scientific copy; or `styles/science.css` is claimed by another in-progress bead.
- **Escalation** Content change → `scoutlens-9a3.1`. Gate change → `scoutlens-uze`.

Every field resolves from this contract plus the audit report. No file, quality
threshold or behavioural decision is left unstated.
