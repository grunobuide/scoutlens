# Changelog

All notable changes to ScoutLens. This project records decisions in
[`docs/decisions-log.md`](docs/decisions-log.md); this file records releases.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versioning is [semantic](https://semver.org/spec/v2.0.0.html): the public
surface being versioned is the **published artifact contract**
(`scoutlens.showcase`), the **explanation contract**
(`scoutlens.explanation`), and the command-line entry points — not the internal
Python API, which is free to move.

## [Unreleased] — the redesigned site

The public site is redesigned under
[`D075`, `D076` and `D077`](docs/decisions-log.md), and renamed Player
Fingerprints, a case study in evaluation (`D079`). The research did not move:
no artifact, value, rounding, metric id, caveat or artifact order changed, and
the thesis and its boundary are rendered verbatim and adjacent (`D066`).

### Added

- **`/case-study/`, "How I built Player Fingerprints"** — the research as six
  decisions, each with the numbers it rests on read from the published
  artifacts, the caveats of every experiment it quotes, and the document behind
  it; where AI fits (coding agents under written contracts, the offline
  explanation toolkit, and no AI in the site); and the engineering pipeline.
  "Case study" is the fourth navigation item (`scoutlens-rdz.13`,
  `scoutlens-rdz.14`).
- **Gates for the new route** — the static-export check, every route-crossing
  end-to-end suite, Lighthouse and the initial-JavaScript budget now cover
  `/case-study/` (`scoutlens-rdz.15`, `scoutlens-rdz.26`).
- **A LinkedIn link** closes `/case-study/`, before the provider boundary. It
  is the site's only personal link, and no email is published (`D077`,
  `scoutlens-rdz.29`).
- **StatsBomb's logo** credits the replication on every route, in the
  provider boundary, and replaces the text badge on the landing's StatsBomb
  source card. The StatsBomb Public Data User Agreement asks for it on
  published analysis. It is StatsBomb's own file, unmodified and served from
  this site (`D078`, `scoutlens-jtt.25`).
- **A StatsBomb section in `DATA_LICENSES.md`**: what the agreement forbids
  and requires, clause by clause, and what the project does about each. The
  file was linked as the whole data boundary but named only the Wyscout
  dataset (`scoutlens-jtt.25`).
- **A link preview.** Every route publishes Open Graph and Twitter card tags
  with its own title and description, one 1200×627 card captured from the
  deployed landing (the question, the boundary sentence and the one real
  example), and a site icon. Before this, a shared link showed no image, or
  StatsBomb's logo (`D080`, `scoutlens-rdz.32`).

### Changed

- **The public name is Player Fingerprints**, "a case study in evaluation",
  replacing Yumusarái Labs and its "Player Fingerprint Lab" descriptor: the
  project is one study, not a lab. The `/lab/` route's nav label and title are
  now "Explorer", and its URL is unchanged. Every technical identifier is still
  `scoutlens` (`D079`, `scoutlens-rdz.31`).
- **The stills and the walkthrough in `docs/media/`** are re-captured from the
  renamed deployment. The walkthrough opens on the shared boundary sentence
  (`D066`) and calls `/lab/` the explorer; no scene was added
  (`scoutlens-jtt.27`).
- **The landing** opens with a question-led h1 whose count is the feature
  catalogue's length, read at build time. A facts strip and "The idea in 30
  seconds" follow the hero, the fingerprint preview draws each family as an
  A/B dumbbell on one 0–100 axis, the four evidence tests share one 0–1 scale,
  and "Behind the project" links to the case study.
- **Palette and type** — the old green-black and lime are gone. Every text
  colour's contrast is measured and recorded in its style layer.
- **`/science/` and `/case-study/` tell one AI story**: no AI in the site and
  none planned, and the machine learning is offline, in the explorer's
  learned weights (`D077`, `scoutlens-rdz.28`).

### Fixed

- **The explorer loads every profile on GitHub Pages**, not only the
  prerendered default. Choosing any other player asked the origin root for
  `/showcase/v2/` instead of `/scoutlens/showcase/v2/` and failed with "The
  selected data file could not be loaded", so no other player's comparison
  could open. The provenance links to the manifest, research summary and
  feature catalog had the same 404, and so did the explorer's "Share this
  profile" link, which pointed at `/lab/` outside the site (`scoutlens-6yh`).

### Known limitations

- **The redesigned copy has had no blind read.** The reader test
  (`scoutlens-rdz.17`) runs after launch, against the live site (`D077`), so
  comprehension of the new pages is not claimed. The comprehension disclosure
  under 1.0.0 stands unchanged.

## [1.0.0] — unreleased

First release candidate. Frozen and audited under `scoutlens-jtt.7.1`; the
evidence packet is [`docs/release-candidate-v1.md`](docs/release-candidate-v1.md).

### The claim, and its boundary

Event-derived profiles contain a reproducible individual fingerprint that
supports same-player temporal retrieval across two chronological halves of one
historical season.

Not claimed, in the artifact and in this file: statistical similarity does not
prove playing style, a statistical neighbour is not a recruitment
recommendation, and nothing here predicts future performance, tactical fit,
value or transfer success.

### Added

- **Published showcase artifact contract `scoutlens.showcase/2.0.0`** — 1,257
  player × competition profiles, a feature catalog, a research summary, a
  learned diagonal representation and a content-addressed payload pin. Every
  profile carries its evidence index, neighbours, uncertainty and caveats.
- **Static site** — three routes (`/`, `/lab`, `/science`). The Fingerprint Lab
  is an interactive evidence browser; `/science` is the method and decision
  trail. No backend, no analytics, no third-party request.
- **Uncertainty layer** — bootstrap rank intervals and neighbour stability,
  published per profile and surfaced in the Lab.
- **StatsBomb replication** — an independent provider and season, as aggregate
  results only.
- **Provider-neutral grounded-explanation toolkit** — an evidence-bundle
  contract with a fail-closed validator, a model-agnostic adapter boundary with
  a conformance suite, a 64-case evaluation corpus with a preregistered gate, a
  typed deterministic fallback, and a local CLI. Offline by default and
  enforced; no provider SDK in the base runtime.
- **Recorded AI evaluation report**
  (`artifacts/ai-evals/grounded-explanations-v1.json`) — byte-deterministic,
  regenerable by one named command, and verified in CI against the committed
  copy.

### Known limitations

These are recorded rather than resolved, and each has an open bead.

- **No demonstration model has been evaluated.** The live evaluation harness,
  its preregistered threshold and its drop rule all exist and are tested
  against stubs, but no model has been run against them. The live gate records
  `not_run`, which is deliberately distinct from a pass. The project therefore
  makes no claim about any model's behaviour (`scoutlens-jtt.6.3` AC3,
  `scoutlens-jtt.6` AC4).
- **Public comprehension was tested with one evaluator, and not validated.**
  Run 1 was a block at 2:53; the 90-second first-understanding goal is a design
  target, not claimed as met (`D056`). Its four findings were remediated
  technically: the AI role (`scoutlens-9a3.11`; `5984287`, `68b55e4`), recall of
  the unsupported claims (`scoutlens-9a3.12`; `5984287`), the team-continuity
  confound (`scoutlens-9a3.13`; `1ad236b`) and the two-period framing
  (`scoutlens-9a3.14`; `9b348fd`). There was no fresh independent retest, so
  comprehension is not claimed as validated or improved, and this is not a
  retroactive pass (`scoutlens-9a3.7`).
- **The v1 cosine audit baseline has no CI coverage.** One payload pin hydrates
  v2 only, so no clean clone can obtain a v1 payload (`scoutlens-jtt.18`).
- **Two RSC prefetch payloads 404 on every page load** of the static export.
  Navigation is unaffected; the console is not (`scoutlens-uze.17`).

### Null results, published

- **Shrinkage did not improve retrieval.** Low-support ratio extremes were
  reduced and retrieval did not improve, so raw ratios remain the default. The
  experiment is published rather than retried differently.
- **Neural contrastive representations did not clear the gate.** The learned
  diagonal metric is what ships.

### Security and privacy

- No credential is required to build, test or deploy anything in this release.
- The published site makes zero third-party requests. Fonts are self-hosted.
- The AI toolkit is a local command-line tool. There is no AI in the published
  site, and nothing in it runs in a browser or a backend.

[1.0.0]: https://github.com/grunobuide/scoutlens/releases/tag/v1.0.0
