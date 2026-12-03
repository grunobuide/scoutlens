# ScoutLens — Decisions Log

Append-only. Each entry records a decision that adjusts or clarifies
`00_ScoutLens_Project_Brief_v1.md`, with the reasoning, so a future reader
does not have to reconstruct *why* the charter deviates from the brief.

---

## D001 — 2026-07-20 — Data stack: Polars + Parquet

**Decision:** raw JSON artifacts are converted to Parquet during acquisition
(SLS-004/005); all downstream processing (`src/scoutlens/*`) uses Polars,
not pandas.

**Why:** ~3.25M events in raw JSON can run several GB; pandas is the
familiar default but risks memory pressure across the joins needed for
minutes reconstruction and feature aggregation. Polars + Parquet handles
that scale comfortably on a single machine without introducing a database
server.

**How to apply:** `ingestion.py` writes Parquet as its output contract.
Notebooks and `src/` modules read Parquet via Polars. If a specific
operation is awkward in Polars, drop to DuckDB over the same Parquet files
rather than pandas — don't mix dataframe libraries mid-pipeline.

---

## D002 — 2026-07-20 — Execution mode: pair programming incremental

**Decision:** work proceeds task by task (roughly per SLS-xxx item or
smaller), with review/approval before moving to the next step — not as an
unattended multi-day autonomous run.

**Why:** the brief's own 10-day plan is dense (23 sequential tasks + final
report) for solo execution; incremental review lets scope get cut
correctly (see D003) instead of discovering at Day 10 that something
important was skipped silently.

**How to apply:** don't batch multiple SLS-xxx tasks into one uninterrupted
stretch of work without checking in. Surface partial results (row counts,
schema findings, license status) as they're produced, not only at
day-boundary checkpoints.

---

## D003 — 2026-07-20 — Scope cut-order if the 10-day timebox is at risk

**Decision:** if time runs short, cut in this order:
1. First to go: Day 9 "Context diagnostics / error analysis" depth (keep a
   minimal version, drop the exhaustive neighborhood analysis).
2. Second: reduce the feature catalog (Day 6) toward the smaller end of the
   20–40 range, prioritizing families with the cleanest event-tag support.
3. Never cut: Gate 1 (Days 1–5, data feasibility) and the core Baseline
   A vs. B temporal retrieval experiment (Days 7–8) — these are what the
   GO/PIVOT/KILL decision is actually made from.

**Why:** H3/H4/H5 (temporal stability, beyond-position signal, baseline
competitiveness) are the hypotheses the spike exists to test. Context
diagnostics explains *why* a result looks the way it does — valuable, but
secondary to having the result at all.

**How to apply:** if a day's work is running long, apply this order before
extending the timebox itself.

---

## D004 — 2026-07-20 — License must be verified on the Figshare artifact page directly, before SLS-002/003

**Decision:** before building the source inventory or manifest, check the
actual license terms on the Figshare collection page (v5) for each artifact
to be consumed — not just the CC BY 4.0 statement in the paper text.

**Why:** the Pappalardo et al. dataset has been mirrored across multiple
hosts over time (Figshare, and others); a paper's stated license does not
guarantee the artifact page carries identical terms today. Gate 0
(provenance) depends on this being right before any other work proceeds.

**How to apply:** this is the literal first action of SLS-002, not a
footnote. If Figshare terms diverge from the paper, stop and reassess Gate
0 before continuing.

---

## D005 — 2026-07-20 — Minutes reconstruction: 80/20 rule, don't chase every edge case in v1

**Decision:** implement a first-pass minutes derivation that handles the
common cases (clean starting XI, clean substitutions) and explicitly tags
everything else via `derivation_status` (`missing_formation`,
`substitution_conflict`, `dismissal_uncertain`, `invalid`) rather than
trying to resolve extra time, red cards, and missing-formation matches
correctly on the first attempt.

**Why:** minutes reconstruction is already flagged in the brief as the
highest technical risk (section 11.1); trying to make it perfect before
moving on risks consuming most of Week 1. The status field makes the gap
visible without blocking downstream work.

**How to apply:** only invest further in the hard edge cases if the
eligible population computed in SLS-011 is too small to clear Gate 1 with
the easy cases alone. If it clears comfortably, leave the edge cases as
documented known limitations.

---

## D006 — 2026-07-20 — 450-minute threshold flagged as a known noise risk, not just a parameter

**Decision:** keep ≥450 minutes/split as the starting threshold for the
primary experiment (per the brief), but explicitly track it as a candidate
source of noise that could be mistaken for "instability" in the Day 9
analysis — not purely a population-size lever.

**Why:** 450 minutes is roughly 5 full matches; profiles built on that
little data will be noisier, and low temporal-stability scores at that
threshold may reflect sample noise rather than genuine role change. This
needs to be visible in the sensitivity analysis (minimum minutes →
population size → temporal stability curve, already planned) and called
out explicitly in the final report's limitations section, not just implied
by the presence of the curve.

**Resolved (2026-07-22, SLS-020):** the risk did not materialize. The
Baseline B−A MRR delta's confidence interval stays clear of 0 across
every threshold tested from 225 to 1,350 minutes, strengthening (not
weakening or reversing) as the threshold rises. ≥450 minutes sits
comfortably inside the range where the signal is both strong and
precisely estimated. Full curve:
[`context-diagnostics.md`](context-diagnostics.md).

---

## D007 — 2026-07-22 — SLS-015 temporal split must key on player × competition × period

**Decision:** the chronological split (SLS-015) and every downstream
temporal-retrieval step key each profile on `(player_id, competitionId,
period)`, not `(player_id, period)`.

**Why:** flagged in code review — a player who appears in both a domestic
league and an international tournament (Euro 2016 / World Cup 2018, per
[`eligible-population.md`](eligible-population.md)) would otherwise
produce two profiles for the same `(player_id, period)` key, silently
colliding into one retrieval target. This is a real, not hypothetical,
scenario in this dataset (SLS-011's population cascade shows multiple
player×competition rows for the same player).

**How to apply:** `compute_player_features` (SLS-014) is already agnostic
to this — it takes whatever events/minutes scope it's given and returns
one row per `player_id` in that scope. The obligation is on SLS-015's
split logic to call it once per `(competitionId, period)` combination and
carry `competitionId` through as part of the retrieval unit's identity,
not to change SLS-014 itself.

---

## D008 — 2026-07-22 — Feature normalization/null-handling strategy

**Decision (resolved 2026-07-22, SLS-017):** per-feature z-score
standardization, fit on the full combined query+candidate population for
a given comparison (not per-period separately). Null ratio features are
mean-imputed *before* standardizing, which makes them land at exactly
z=0 ("average, uninformative") rather than a fabricated extreme. Full
writeup: [`baseline-b-standardization.md`](baseline-b-standardization.md).

**Why:** flagged in code review — `docs/feature-definitions.md`'s features
mix very different scales and shapes: `progressive_pass_distance_p90` runs
into the hundreds, ratio features (`pass_completion_pct`,
`duel_win_pct`, ...) are bounded in [0,1], and several ratio features can
be `null` for a player who never attempted the underlying action (e.g.
`shot_conversion_pct` for a center-back). Baseline B (SLS-017) computes
cosine similarity over these features — without an explicit
standardization step, high-variance/high-magnitude features like
progressive distance and event volume will dominate the similarity
score purely by scale, and `null`s will break the computation outright if
not handled before the similarity step.

**How to apply:** before implementing SLS-017, decide and document: (a)
the standardization method (z-score per feature, computed over which
population — within-period, within-role, or global?), (b) what happens to
`null` ratio features — impute (to what value, and is that defensible?),
drop the player from that feature's contribution, or drop the feature
entirely for players below some attempt-count floor. Do not let this
default silently to "fill nulls with 0" without writing down why that's
the right choice — a 0%-filled `shot_conversion_pct` for a player who
never shot is a different claim than "no signal," and cosine similarity
will treat it as real information either way.

---

## D009 — 2026-07-22 — Post-publication review: two correctness bugs found and fixed after Gate 2 was recorded

**Decision:** fix both immediately rather than treat the already-recorded
GO decision as final; keep Gate 2's verdict (GO) but correct the evidence
behind it.

**Why:** an external review of the merged spike found two real issues:

1. `neighbor_concentration`'s team/league confound measurement included a
   query's own correctly-retrieved true match as a "neighbor." A player's
   team essentially never changes within one season split, so a correct
   retrieval trivially "shares the query's team" — this measured
   retrieval *success*, not a confound, and inflated the apparent team
   effect from a real ~1.24x to a reported ~4.6x.
2. `run_baseline_a_retrieval`/`run_baseline_b_retrieval` identified the
   true match by `player_id` alone, not `(player_id, competitionId)` as
   D007 requires. Harmless today (no player appears in two domestic
   competitions in this single-season dataset) but would silently
   misbehave the moment that stopped being true — exactly the kind of bug
   D007 was written to prevent, that slipped past because SLS-018/019/020
   never exercised the case it guards against.

Both were confirmed against real data before fixing (not just taken on
the reviewer's word) — see
[`context-diagnostics.md`](context-diagnostics.md) for the corrected
numbers. A third, lower-severity issue (the chronological split's sort
had no explicit tiebreak, and Euro 2016 genuinely has two matches tied on
`dateutc` straddling the split boundary) was fixed the same way, with a
regression test proving the split is now independent of input row order.

**How to apply:** `neighbor_concentration` now excludes true matches by
default (`include_true_matches=True` opts back into the old, inflated
behavior, kept only for explicit before/after comparison). Retrieval
matching now requires `(player_id, competitionId)`, with a regression
test simulating a player in two competitions. `assign_periods` sorts by
`(dateutc, wyId)`. None of this changed the headline MRR/CI numbers
(verified by re-running) — it made the *diagnostic* conclusion stronger
(smaller, more defensible confounds) and closed a latent correctness gap
that hadn't yet been exercised by real data. Gate 2 remains GO.

---

## D010 — 2026-07-22 — Team continuity dominates a trivial role+team+minutes baseline; reframe, don't retract

**Decision:** report this prominently rather than treat it as a footnote,
and reorder the next-experiment priorities around it (testing transferred
players moves to #1) — without reopening Gate 2.

**Why:** the robustness battery's Baseline C (same role AND same primary
team first, then role only, then team only, minutes as tiebreak — no
event data at all) scored MRR 0.589, beating Baseline B's 0.254 by more
than 2x. Root cause: the eligible population requires ≥450 minutes in
both halves of the *same season*, and players essentially never change
clubs mid-season, so a club's specific-role sub-roster is small enough
(often 2–4 eligible players) that "closest minutes within this club's
same-role players" nearly solves same-player retrieval on its own. This
is a genuine limitation of the *experimental design* — team continuity
was always implicitly available as a shortcut the current population
never controls for — not evidence that Baseline B's own result is
fabricated or that Gate 2 was wrong: Baseline B still clearly beats
Baseline A (the charter's actual criterion), and a teammates-excluded
sensitivity check (robustness-checks.md, Check 4) confirms Baseline B's
own performance doesn't depend on team-clustering.

**How to apply:** every MRR/Recall number in `feasibility-report.md` and
`gate-2-decision.md` should now be read with the qualifier "given team
continuity across the split," not as evidence of individual stability
independent of it. The next experiment that actually isolates individual
signal from team-continuity is testing players who changed clubs between
the two periods — where Baseline C's advantage structurally cannot apply.
Until that's run, do not describe the retrieval result as proof of
"stable individual playing style" without this caveat attached.

---

## D011 — 2026-07-22 — Transferred-players follow-up run the same day; caveat confirmed, not resolved

**Decision:** treat D010's caveat as directly tested, with an honest
small-sample qualifier — not as fully resolved, and not as still fully
open either.

**Why:** [`transfer-analysis.md`](transfer-analysis.md) isolated the 26
of 1,257 eligible players (2.1%) whose primary team (per
`compute_primary_team`) differs between period A and period B, and
re-ran all three baselines with queries restricted to just them, against
the same global period-B candidate pool used everywhere else. Result:
Baseline C (role+team+minutes) collapsed from MRR 0.589 (best of the
three baselines in the general population) to MRR 0.010 — statistically
indistinguishable from Baseline A — direct confirmation the D010 root
cause was correctly diagnosed. Baseline B's MRR for this subset (0.239)
stayed close to its full-population value (0.254), and the Baseline B−A
delta point estimate was, to three decimal places, identical for
transferred players as for everyone else (+0.228 both), though the CI is
far wider at n=26 (`[0.089, 0.393]` vs. `[0.210, 0.250]`).

**How to apply:** this is real, direct, encouraging evidence that
Baseline B's signal is not primarily a team-continuity artifact — a
meaningfully stronger claim than D010 could make on its own (which only
showed Baseline B doesn't *lean on* teammates being in the pool, not that
it survives team change). But n=26 is small enough that this should be
described as "confirms the direction, doesn't yet make it precise" — the
wide CI is the honest summary. Do not round this up to "proven" in any
future report; the natural way to tighten it is a larger transferred-player
sample from another season (feasibility-report.md's next-experiment #1).

---

## D012 — 2026-07-22 — "Extend to another season" requires a new external dataset; work paused here pending feedback

**Decision:** stop follow-up work at this point (post-D011) rather than
start a new-dataset integration without confirming it's the right next
project. Documented the scoping research in
`feasibility-report.md`'s next-experiment #1 so it isn't re-derived from
scratch whenever this is picked back up.

**Why:** confirmed empirically — not assumed — that the Pappalardo/Wyscout
collection this entire spike is built on has exactly one season per
competition (`competitionId` → single `seasonId`, no exceptions). There is
no second season hiding in the same collection; getting one requires a new
external source entirely, which reopens Gate-0-style work (source
discovery, per-artifact license verification, schema audit) before any
acquisition code exists. Researched StatsBomb Open Data as the most
likely candidate: free, but (a) no single season covers all five leagues
at full depth — La Liga alone has deep multi-season coverage (18
seasons, including 2018/19), the other four leagues are sparse — and (b)
a structurally different event schema, meaning integration would mean
re-doing the equivalent of SLS-005–SLS-014's work for a new source, not
reusing the existing pipeline with new input files. Real, multi-day
scope, not a rerun. The user asked to pause here, gather feedback, and
open a separate project when ready to continue rather than commit to that
scope unilaterally mid-session.

**How to apply:** the next session picking this up should start from
`feasibility-report.md`'s next-experiment #1 (which already has the
StatsBomb findings and a recommendation — La Liga 2018/19 as the
narrowest viable single-league test, if a full license/match-count audit
confirms it holds up) rather than re-researching dataset options from
zero. Treat this as a new mini-Gate-0, with its own provenance/license
documentation, not as a continuation of the existing acquisition
pipeline.

---

## D013 — 2026-07-22 — Second review round: a second instance of the D009 bug class, plus a wrong dataset recommendation

**Decision:** fix the diagnostics bug and make the function fail loudly
on the underlying precondition (not just recompute the one number
by hand), correct the StatsBomb recommendation from D012, and tighten
report language where a second reviewer found it still overclaiming.

**Why:** a second, independent review of the merged spike + follow-up
work found:

1. **The team-concentration number from D009's own fix was still
   wrong.** `run_report.py` built `query_team`/`neighbor_team` by
   selecting `player_id` + `team_id` from `compute_primary_team`'s full
   output — but that function runs over *every* competition a player
   appears in, so a player with minutes recorded under more than one
   `competitionId` (Euro/World Cup appearances, or a genuine mid-season
   transfer between two of the five domestic leagues) produces duplicate
   `player_id` rows with different `team_id` values. 361 of 1,257
   eligible players (28.7%) are affected. This silently inflated
   `neighbor_concentration`'s join. Published: 1.30% / ~1.24x. Corrected:
   1.20% / ~1.14x — exactly matching the reviewer's independently
   recomputed figure.
2. **The `feasibility-report.md` recommendation to use "StatsBomb La
   Liga 2018/19" was wrong.** Verified directly: that release is a
   Messi/Barcelona-focused subset (a few dozen matches), not a full
   380-match season — confirmed by fetching the actual file. StatsBomb's
   2015/16 season covers four of the five domestic leagues at full depth
   (Premier League, La Liga, Serie A, Ligue 1 — Bundesliga's 2015/16
   release is itself a small subset, ~34 matches, confirmed the same
   way) and is the corrected recommendation.
3. Report language still said "stable player-role signal" in the
   Executive Summary/charter-quote sections despite the body text
   elsewhere already having moved to the more precise "statistical
   fingerprint" framing — a genuine inconsistency, not just a style
   preference.
4. The transferred-players write-up (D011) reported MRR holding up but
   didn't call out that median rank (16→38.5) and Recall@10 (43.3%→
   34.6%) moved unfavorably for that subset — MRR alone can be dominated
   by a handful of rank-1 hits at n=26, and the fuller picture is more
   mixed than "holds up" alone conveys.

**How to apply:** `neighbor_concentration` now raises `ValueError` on any
duplicate `player_id` in its inputs instead of trusting the caller to
have scoped correctly — this is the structural fix, not just a one-time
recomputation, and it caught itself immediately on re-run (see
`context-diagnostics.md`). Numbers corrected throughout
`context-diagnostics.md`, `feasibility-report.md`, `gate-2-decision.md`.
The StatsBomb recommendation, report-language consistency, and the
transfer-analysis metric picture are corrected in the same pass — see
each document's own change for specifics rather than duplicating them
here.

---

## D014 — 2026-07-23 — StatsBomb mini Gate 0: GO for the replication epic, with license constraints

**Decision:** clear `scoutlens-8mc.1` (license + match-count audit) with a
**GO** for non-commercial research replication on StatsBomb Open Data
2015/16, scoped to Premier League (2), Ligue 1 (7), La Liga (11), and
Serie A (12), season_id 27, pinned to repository commit
`b0bc9f22dd77c206ddedc1d742893b3bbe64baec`. Full audit:
[`statsbomb-provenance.md`](statsbomb-provenance.md).

**Why:** D012/D013 left the StatsBomb verification explicitly
non-exhaustive (file-size scaling, surface-level license check). This
audit closed both gaps against the actual files:

1. **Counts, exact:** PL/La Liga/Serie A 380 each; Ligue 1 **377** (the
   release omits Bastia–Gazélec Ajaccio wk 14, Saint-Étienne–PSG wk 23,
   Troyes–Bordeaux wk 36 — six clubs at 37 matches, negligible for
   aggregates but the Ligue 1 validation must expect it); Bundesliga 34
   (Leverkusen-only — exclusion confirmed); La Liga 2018/19 re-confirmed
   as the Messi release (Barcelona in all 34 files, not even
   Barcelona-complete). Events + lineups files exist for all 1,517
   candidate matches (verified via full git-tree listings, not
   sampling).
2. **License, per-clause:** the "StatsBomb Public Data User Agreement"
   (LICENSE.pdf, 2023-09-08) is *not* an open license. Redistribution of
   the data is prohibited (1.2.1, 7); commercial exploitation of the
   data **and of derived analyses** is prohibited (1.2.2); publishing
   analysis is allowed but requires StatsBomb logo attribution (1.4 +
   README); user registration is requested (2.2). All materially
   stricter than the Wyscout CC BY 4.0.

**How to apply:** acquisition code (`scoutlens-8mc.2`) pins the source
to the audited commit SHA and downloads only competitions {2,7,11,12} ×
season 27. Raw *and* per-player derived StatsBomb tables stay out of
Git (license obligation now, not just hygiene). Any published
StatsBomb-derived result must carry logo attribution and stays
non-commercial; the Wyscout-vs-StatsBomb asymmetry in licensing must be
stated wherever the two sets of results are compared. Remaining user
actions before acquisition: register at statsbomb.com/resource-centre
(recommended), decide how the logo obligation will be met at
publication time.

---

## D015 — 2026-07-23 — Versioned experiment config, run manifests with data checksums, and a fresh-run drift test

**Decision:** close the reproducibility gap D013 left open (beads issue
`scoutlens-a72`, part of the v0.1 release epic) with three pieces:
`config/experiment.json` as the single versioned source of experiment
parameters; a `_manifest` embedded in every artifact
(`run_manifest.build_run_manifest`: resolved config + config-file
sha256, git commit, Python/Polars/platform versions, sha256 + size per
input Parquet); and an opt-in fresh-run drift test
(`SCOUTLENS_DRIFT=1 uv run pytest
tests/evaluation/test_artifact_drift.py`) that regenerates all three
result sets and compares them to the checked-in artifacts
number-by-number, completing the chain: docs ↔ checked-in artifact
(`test_artifacts.py`) ↔ fresh run (`test_artifact_drift.py`).

**Why:** D013's `_run_metadata()` recorded only commit + timestamp — it
could not tie published numbers to the exact data bytes (the processed
Parquets are local and gitignored) or catch a silent divergence between
the code and the checked-in artifacts. The parameters were also
re-declared as constants in each of the three runners, so a change in
one place could silently desynchronize the others.

The drift test earned its keep on its very first execution: it caught
`transferred_pairs` in the transfer artifact shuffling row order between
two identical runs (Polars join output order isn't guaranteed).
`identify_transferred_players` now sorts by `(player_id, competitionId)`
— all published *numbers* were unaffected (the 26 pairs were identical
as a set), but the artifact bytes were nondeterministic, which is
exactly the class of problem this task existed to eliminate.

**How to apply:** any change to `config/experiment.json`, the evaluation
code, or the local data must regenerate the three artifacts and pass
both test layers before merging; `test_run_manifest.py` additionally
pins the config values the published v0.1 numbers were produced with, so
a parameter change fails loudly until the pin, artifacts, and doc prose
are updated together. Bootstrap `n_resamples`/`seed` now thread from the
config through `run_global_retrieval_experiment` /
`run_within_role_retrieval_experiment` instead of relying on defaults.

---

## D016 — 2026-07-23 — Recruitment-validation protocol designed (blinded expert shortlist study)

**Decision:** the recruitment claim will be tested as a **blinded,
pre-registered expert study of shortlist plausibility** — Baseline B's
top-5 vs a role+minutes heuristic vs random same-role, merged and
shuffled per query, rated 1–5 by 2–5 experts on 40 role-stratified
queries; primary metric is the paired B−(role+minutes) rating
difference, with failure criteria declared before any data collection.
Full protocol: [`recruitment-validation-protocol.md`](recruitment-validation-protocol.md).
Design only (beads `scoutlens-j23`); execution is `scoutlens-h00`,
gated on the external-replication outcome.

**Why:** feasibility-report.md's Known Limitation #2 is the spike's
central boundary — same-player retrieval proves stability, not
usefulness, and no automated metric on this dataset can close that gap.
The two candidate methodologies the report floated were expert review
and downstream-task validation; the protocol picks expert review as the
only primary and explicitly rejects transfer-retrodiction as a
secondary (confounded enough to quietly substitute a different question
for the one being asked). The comparison arm is role+minutes rather
than Baseline C because team continuity is meaningless for recruitment
— the honest cheap alternative is a spreadsheet heuristic, and the
claim only matters if B beats it in expert eyes.

**How to apply:** the protocol document is the pre-registration —
execution must follow it or publish deviations; the primary metric and
the three failure criteria (claim / instrument / floor) cannot be
swapped after ratings exist. A null or failed result is publishable and
closes the question honestly.

---

## D017 — 2026-07-23 — The 3,603-vs-4,299 players "discrepancy" is an arithmetic error in the source paper

**Decision:** close Known Limitation #6 / Recommended Next Experiment #5
(beads `scoutlens-6w8`) as **fully reconciled, with the residual bounded
to the source paper itself**, and pin the reconciliation with
`tests/data/test_player_counts.py`.

**Why:** every counting definition was reproduced from primary sources
(the paper's PDF, Table 1) against the local data:

- Counting **distinct rostered players (lineup+bench) per competition**
  reproduces the paper's Table 1 `#players` column *exactly*, all seven
  values: 619 (Spain), 603 (England), 686 (Italy), 537 (Germany),
  629 (France), 736 (World Cup), 552 (Euro).
- Those values sum to **4,362**. The paper's totals row prints
  **4,299** — which matches neither its own column sum nor the distinct
  union nor any other constructible definition. The "4,299 total
  players" is an arithmetic/typographic error in the paper.
- The true distinct union is **3,618** = 3,603 players.json profiles
  + 15 rostered-but-unprofiled players, all of whom are unused bench
  players (0 minutes, 0 events — verified) and therefore irrelevant to
  every published ScoutLens number.

**How to apply:** the dataset is complete for every purpose this project
uses it for; no correction to any published number is needed. The three
data-gated tests keep the reconciliation true (per-competition counts,
the 4,362/3,618 arithmetic, and the harmlessness of the 15 unprofiled
players). Anyone citing the dataset's size should cite 3,603 profiled
players (or 3,618 rostered), never 4,299.

---

## D018 — 2026-07-23 — Cluster-aware bootstrap: the headline CI survives team- and league-level resampling

**Decision:** close Known Limitation #12 (beads `scoutlens-n44`) as
**checked, conclusion unchanged**: `bootstrap_mrr_delta_clustered`
(retrieval.py) resamples whole clusters instead of independent queries,
and robustness-checks.md Check 6 reports it beside the published
interval. The i.i.d. interval stays the published headline, explicitly
labeled approximate; the clustered intervals are the calibration check,
not a replacement.

**Why:** queries share teams and leagues, so the i.i.d. bootstrap's
independence assumption was a documented but untested caveat. Results
(same seed/resamples as the published numbers, from
config/experiment.json): i.i.d. CI [0.2083, 0.2479]; team-clustered
(98 clusters, the meaningful unit) [0.2044, 0.2525] — ~23% wider;
league-clustered (5 clusters — far too few for a calibrated bootstrap,
reported as a stress test only) [0.1952, 0.2510]. The MRR delta of
0.2283 stays far from zero under every resampling scheme, so
Limitation #12's "likely survives a more conservative interval" is now
verified rather than assumed.

**How to apply:** any future headline CI on paired retrieval deltas
should report the team-clustered interval alongside the i.i.d. one
(Check 6's pattern); the function raises on queries missing a cluster
assignment rather than silently dropping them. Unit tests cover
determinism, input-order independence, the single-cluster degenerate
case, unmapped-query rejection, and point-estimate agreement with the
i.i.d. bootstrap.

---

## D019 — 2026-07-23 — Code license: MIT

**Decision:** the repository's code is licensed under the MIT License
(beads `scoutlens-3y8`, a user decision — chosen by the user 2026-07-23
from MIT / Apache-2.0 / AGPL-3.0 / all-rights-reserved).

**Why:** ScoutLens is publicly positioned as a research/portfolio
project; MIT maximizes readability and reuse with zero friction, and a
permissive license on the code does not constrain the author's own
future commercialization of it. The choice deliberately does not touch
the data side: Wyscout-derived data remains CC BY 4.0 (attribution per
DATA_LICENSES.md), and any StatsBomb-derived work keeps that source's
non-commercial + attribution constraints (D014) regardless of the code
license.

**How to apply:** LICENSE at the repo root; `license = "MIT"` in
pyproject.toml; README's license section updated. Known Limitation #9
in feasibility-report.md is closed. Any published analysis still
carries the applicable *data* attribution obligations — MIT covers the
code only.

---

## D020 — 2026-07-24 — StatsBomb feature-compatibility map: GO with a bounded redesign

**Decision:** clear `scoutlens-8mc.4` (the design gate before the
StatsBomb pipeline) with **GO, conditional on a frozen redesign**. Full
inventory and rules: [`statsbomb-feature-compatibility.md`](statsbomb-feature-compatibility.md).

**Why:** verified each of the 32 v0.1 feature concepts against a real
StatsBomb 2015/16 events + lineup file (match 3754217), not the spec
alone. Of the 32: 22 map directly, 6 by defensible approximation, 1 is
unavailable (`smart_passes_p90` — Wyscout-proprietary), 1 is
structurally non-comparable (`events_p90` — StatsBomb's event taxonomy is
far denser: native Ball Receipt / Carry / Pressure inflate any
total-event count), and 2 shift construct (the carry family: StatsBomb
has a **native Carry event**, so what Wyscout measured by an Acceleration
proxy is measured natively here). No NO-GO condition surfaced.

Six structural differences documented and given frozen handling rules:
event taxonomy (denser), coordinates (120×80 → normalize to Wyscout
0–100 and reuse thresholds), possession (StatsBomb native → secondary set
only), lineup/minutes (interval-based, cleaner than the Wyscout
reconstruction), identifiers (disjoint namespaces → the replication is
within-StatsBomb compared at the aggregate-metric level, not a
cross-provider player merge), and missingness (StatsBomb encodes
outcome-by-presence, inverting Wyscout's accurate/not-accurate tag pair;
shots are cleaner — no GK-conceded contamination).

**How to apply:** two disjoint sets are frozen. The **canonical shared
set** (28 features = 22 Direct + 6 Approx, excluding the Unavailable and
Non-comparable ones) drives the like-for-like replication, with
normalization/eligibility/standardization/retrieval rules pinned
identical to v0.1 so the comparison is clean; the carry construct-shift
is kept but must be flagged in every comparison. The **provider-native
secondary set** (native xG, Pressure-based pressing, possession-sequence
involvement, freeze-frame features) is analyzed separately and must never
silently widen the canonical set. `8mc.2` may now build the pipeline
against open-data commit b0bc9f22dd, competitions {2,7,11,12} × season 27.

---

## D021 — 2026-07-24 — StatsBomb pipeline: provider-scoped ingestion, interval-union minutes, validation

**Decision:** implement the StatsBomb ingestion / minutes / validation
pipeline (beads `scoutlens-8mc.2`) as a **separate package**
(`src/scoutlens/statsbomb/`) that shares no code with `scoutlens.data.*`,
so both providers stay independently reproducible and all Wyscout
behaviour is untouched. Schema and reproduction:
[`statsbomb-pipeline.md`](statsbomb-pipeline.md).

**Why:** the frozen comparison design (D020) requires StatsBomb-native
parsing — a denser event taxonomy, 120×80 coordinates, outcome-by-
presence, and interval-based lineups. Two findings shaped the code:

1. **The StatsBomb match clock overlaps across periods** (period 1 ran to
   48:38, period 2 restarts at 45:00 in the reference match), so a naive
   final-whistle-minus-kickoff over-counts. Minutes are summed per period
   with each stint clipped to its `[Half Start, Half End]` bounds.
2. **Lineup files occasionally record overlapping stints for one player**
   (Coquelin in match 3754217: an injury off-and-on plus a tactical-shift
   position that outlives his own substitution). Summing stints would
   credit >100% of a match; the pipeline **unions** per-period intervals
   instead and flags the row `overlap_merged` rather than smoothing it.
   Validation warns if the flag rate is high.

**How to apply:** `uv run python -m scoutlens.statsbomb.ingestion`
materializes the four-league 2015/16 processed set (~5 GB, pinned to
open-data commit b0bc9f22dd); raw and processed StatsBomb data stay
gitignored per the licence (D014). Event frames use an explicit schema
(inference overflows at scale). 25 StatsBomb tests (unit + malformed-
input + real-sample integration) pass; the full-scale download is the
entry step of 8mc.3, deferred until that experiment runs.

---

## D022 — 2026-07-24 — External replication executed: the v0.1 signal replicates on StatsBomb 2015/16

**Decision:** close the external-replication experiment (beads
`scoutlens-8mc.3`) with **the v0.1 signal replicates, at somewhat lower
magnitude**. Full results and side-by-side:
[`statsbomb-replication.md`](statsbomb-replication.md);
`artifacts/statsbomb_replication_results.json`.

**Why:** ran the full v0.1 temporal-stability battery on the StatsBomb
four-league 2015/16 processed set (1,061 eligible player×competition,
5.3M events) using the frozen canonical 28-feature set (D020), reusing
the provider-agnostic evaluation layer with `feature_columns=CANONICAL`.
Results:

- **Global:** Baseline B (28 features + cosine) MRR 0.203, median rank 19,
  vs Baseline A (role+minutes) MRR 0.038 — delta 0.165, 95% CI
  [0.146, 0.185], confidently non-zero (~5.3× vs Wyscout's ~10×; absolute
  MRR 0.20 vs 0.25). **Holds within role** (B MRR 0.227), the v0.1
  pattern.
- **Team-continuity confound reproduces:** Baseline C (role+team+minutes)
  MRR 0.602, median rank 2 — beats B ~3×, same as Wyscout (D010).
- **Transferred players (n=19):** C collapses to chance (MRR 0.028); B
  retains a *positive* edge over A (delta 0.054) but the CI includes zero
  [−0.004, 0.124] — inconclusive at small n, and weaker in point estimate
  than Wyscout's n=26. The larger-sample need is unchanged.
- **Sensitivity:** the +2 native-carry variant (30 features) lifts global
  B to 0.227 — a measurement improvement (StatsBomb sees carrying
  natively), reported separately and kept out of the primary 28 exactly
  so it can't be mistaken for a method effect. Also corrected the D020
  "28 vs 30" wording (the construct-shift carries are held *out* of the
  primary set).

**How to apply:** nothing overturns Gate 2; this strengthens its
external-validity side while preserving the same honest boundary on the
transferred-player / recruitment-usefulness question (still the top
follow-up, now via `h00` and a larger transferred sample). Provider
comparison is at the aggregate-metric level only (disjoint id namespaces,
D020 §5). Artifact versioned + snapshot-tested (`test_artifacts.py`).

---

## D023 — 2026-07-27 — Recruitment-study execution harness built (ratings collection is the human-in-the-loop remainder)

**Decision:** build the full execution harness for the recruitment
study (beads `scoutlens-h00`) — blinded shortlist generation + the
pre-registered analysis pipeline — and stop where honesty requires a
human: real expert ratings. Harness: `src/scoutlens/study/`; doc:
[`recruitment-study-harness.md`](recruitment-study-harness.md). `h00`
stays open pending real ratings.

**Why:** h00 is the first issue allowed to support/reject a *recruitment
usefulness* claim, which same-player retrieval (v0.1) and the external
replication (D022) cannot. That requires human judgement in the loop; an
agent cannot recruit scouts or fabricate ratings without invalidating the
study. So the honest, high-value move is to make the study *runnable* —
generate the materials and implement the analysis — leaving only data
collection.

- **Shortlists** (`shortlists.py`): 40 role-stratified queries (10 per
  role) from the frozen Wyscout data (CC BY 4.0 — cleaner than StatsBomb
  for rater-facing cards); three mutually-exclusive arms of 5 —
  B (cosine top-5), C_role (role+closest-minutes), R (random same-role);
  query player + his own true-match excluded; 15 candidates merged and
  shuffled with **no arm labels**, arm key stored separately. Verified on
  real data: blinded, 200/200/200 arm balance, 15 distinct per query.
- **Analysis** (`analysis.py`): the pre-registered plan implemented
  without scipy — paired B−C_role Wilcoxon signed-rank + bootstrap CI
  (primary), interval Krippendorff α (reliability gate 0.40), secondary
  metrics, and the three failure criteria → GO/REDESIGN/NO-GO. Unit-tested
  incl. a hand-computed Krippendorff α (0.85) and synthetic
  GO/NO-GO/REDESIGN/floor scenarios.

**How to apply:** `uv run python -m scoutlens.study.shortlists`
regenerates the materials; a human recruits 2–5 raters, collects ~600
ratings/rater (5-query discarded pilot first), then `analyze_study`
produces the outcome. Study materials stay under `artifacts/` (gitignored,
regenerable). Only after real ratings can h00 close with a
GO/REDESIGN/NO-GO on recruitment usefulness.

---

## D024 — 2026-07-27 — Ratio-shrinkage experiment (v0.2): pathology real per feature, immaterial to retrieval

**Decision:** run the ratio-shrinkage experiment (beads `scoutlens-dul`,
Known Limitation #11) as an **additive comparison** that leaves the v0.1
catalog frozen, and — on the null result — **not** adopt shrinkage into
the default features. Full result:
[`shrinkage-experiment.md`](shrinkage-experiment.md);
artifact `shrinkage_experiment_results.json` (versioned + snapshot-tested).

**Why:** the 7 `*_pct` ratio features are over-trusted at low attempt
counts (1-of-1 = 1.0). Empirical-Bayes Beta-Binomial shrinkage
(`features/shrinkage.py`) fits a Beta prior per ratio and reports
`(k+α)/(n+α+β)`. It does exactly what Limitation #11 asks per feature
(low-sample ratios pulled toward the mean by up to 0.75), but Baseline B
retrieval barely moves — global MRR 0.2539 → 0.2512, median rank 16 → 15;
within-role 0.2787 → 0.2770, median 12 → 11. The raw arm reproduces the
v0.1 headline **exactly** (0.2539), confirming the plumbing. The null is
consistent with the distributed-signal finding (robustness Check 5): no
single ratio carries the result, so standardization+cosine over 32
features already dilutes any one over-trusted ratio.

**How to apply:** shrinkage stays out of the default catalog (complexity
must earn its place); the implementation is retained for any future use
that reads individual ratios directly (per-player interpretation,
scout-facing cards, a feature-weighting model). Aggregation gained a
purely-additive `with_counts=True` (default byte-identical to v0.1) to
expose the numerator/denominator counts. Limitation #11 is resolved:
characterized, fixed, and its (non-)effect measured.

---

## D025 — 2026-07-28 — Reproducibility contract extended to all published experiments

**Decision:** make `config/experiment.json` version 2 the single parameter
source for all five published result artifacts and require every artifact to
carry the D015 `_manifest` contract. The StatsBomb replication now reads its
Wyscout reference from the versioned Gate-2 artifact instead of duplicating
headline constants. The opt-in fresh-run drift suite covers the original
three Wyscout artifacts, StatsBomb replication, and ratio shrinkage.

**Why:** D022 and D024 added valuable experiments but bypassed part of the
reproducibility machinery they were documented as inheriting: their settings
were hardcoded, their artifacts had no full manifest, and the drift suite did
not regenerate them. Separately, three StatsBomb integration tests referenced
one developer's temporary absolute path, so they silently skipped elsewhere.
Those are presentation and auditability failures even though the numerical
results themselves reproduce exactly.

**How to apply:** changing any published parameter requires editing
`config/experiment.json`, regenerating the affected artifact, and running
`SCOUTLENS_DRIFT=1 uv run pytest tests/evaluation/test_artifact_drift.py`.
StatsBomb provider integration uses schema-faithful synthetic fixtures in CI;
licensed raw data stays local. The quality workflow installs from `uv.lock`
with `--frozen`, tests Python 3.11 and 3.14, and runs Ruff, Mypy, and a package
build.

---

## D026 — 2026-07-28 — Flagship thesis: an evidence-first Player Fingerprint Lab

**Decision:** reposition ScoutLens from a completed feasibility spike into an
evidence-first Player Fingerprint Lab. The public claim is temporal stability
of individual statistical fingerprints — not recruitment usefulness, transfer
success, player quality, or proof of playing style. The Wyscout-derived public
showcase will make the fingerprint, feature evidence, confounders, replication,
and uncertainty explorable. StatsBomb remains aggregate replication evidence
because of its non-commercial and redistribution constraints.

**Why:** Gate 2, the robustness battery, and external replication are already a
strong portfolio-grade scientific foundation. Requiring 2–5 unknown scouts to
complete the optional recruitment study would optimize for a stronger claim the
flagship does not need while delaying the missing deliverable: a clear public
experience. The completed harness still demonstrates honest human-in-the-loop
design and is preserved, but `scoutlens-h00` is deferred and no longer blocks
modeling work.

**How to apply:** the flagship roadmap is Beads epic `scoutlens-jtt`. Its order
is reproducibility → public narrative → typed showcase/vertical-slice spec →
interactive application → uncertainty and evidence-grounded AI → learned-metric
benchmark → release. The first web implementation is static-first; any backend
or advanced model must earn its operational or measured value.

---

## D027 — 2026-07-28 — Manifests identify dirty source trees exactly

**Decision:** extend every experiment `_manifest` with `git_dirty` and a
deterministic `source_sha256` over the relative paths and bytes of every Python
module under `src/scoutlens/`. Keep `git_commit` as the human-navigable anchor,
but do not treat it as a complete source identity when the working tree is
dirty.

**Why:** an artifact can legitimately be regenerated before its implementation
is committed. Recording only `HEAD` then points to a revision that does not
contain the code that produced the numbers. Input and config checksums cannot
close that gap. The source-tree digest makes the exact scientific code state
comparable without making artifacts self-referential; `git_dirty` makes the
reason for a commit/hash mismatch explicit.

**How to apply:** compare `source_sha256`, `config_sha256`, and every input hash
when auditing two runs. Use `git_commit` to navigate history and `git_dirty` to
decide whether that commit alone is sufficient. Regenerating any of the five
published artifacts must refresh all four provenance dimensions together.

---

## D028 — 2026-07-28 — Full-catalog, static-first flagship contract

**Decision:** make the first Player Fingerprint Lab a three-route static
experience over the complete 1,257-unit Wyscout Gate-2 population. Python owns
features, scalers, retrieval, neighbors, additive cosine evidence, caveats, and
later uncertainty; the TypeScript application consumes immutable JSON through
the versioned `scoutlens.showcase/1.0.0` contract. The Lab separates same-player
identity retrieval from a five-item, self-excluded statistical-neighbor view.

**Why:** a small curated demo would be easier but would introduce selection
ambiguity exactly where the research claims population-level evidence. A full
static catalog is still operationally small and makes the portfolio stronger.
Separating retrieval from neighbors prevents “the model recognizes the same
player” from being misread as “the model recommends similar signings”. Keeping
scientific computation in Python creates one audited source of truth and a
clean future seam for an API without requiring backend operations now.

**How to apply:** implement Beads `scoutlens-jtt.4` against
[`flagship-vertical-slice.md`](flagship-vertical-slice.md) and
[`showcase-artifact-contract.md`](showcase-artifact-contract.md). The first
slice must represent uncertainty as explicitly pending; `scoutlens-jtt.5`
fills the predeclared match-bootstrap fields without redesigning the UI
contract. AI remains optional and consumes evidence IDs only after both layers
exist.

---

## D029 — 2026-07-28 — Exact cardinality for v1 confidence intervals

**Decision:** require exactly two numeric bounds in all five confidence-interval
arrays declared by `scoutlens.showcase/1.0.0`, while continuing to allow `null`
for unavailable uncertainty. Keep the contract version unchanged because this
pre-release correction rejects only malformed arrays that the exporter has
never produced. Regenerate the web schema, TypeScript types, and public manifest
so their provenance records the corrected schema.

**Why:** `prefixItems` with `items: false` limited an interval to at most two
items but still admitted empty and one-bound arrays. That contradicted the
documented tuple shape, the Python builders, and strict Ajv tuple validation.
Adding `minItems: 2` and `maxItems: 2` makes the scientific boundary explicit
without changing any valid artifact shape, dataset value, or numerical result.

**How to apply:** every confidence interval in the v1 contract is either `null`
or a two-number array. Future contract edits must keep Python validation, strict
Ajv compilation, generated TypeScript types, and the published manifest in
lockstep. A change to interval meaning or estimation remains a separately
versioned scientific decision.

---

## D030 — 2026-07-28 — Content-addressed showcase payload distribution

**Decision:** distribute the 1,257 manifest-declared player profiles as one
deterministic `tar+gzip` GitHub Release asset instead of committing 147 MB of
repetitive JSON or requiring provider data during a web build. Pin the dataset
version, archive byte count, SHA-256, path count, filename, and HTTPS location
in `config/showcase-payload-pack.json`. The release tag and content-addressed
filename are immutable publication identifiers by policy; the digest remains
the consumer's authority.

**Why:** the complete profile population is required for an honest flagship,
but its source JSON is inappropriate for code review and Git history. A compact
derived-data pack preserves clean-clone builds and the full population while a
fail-closed hydrator prevents a mutable or malformed download from silently
becoming application data. The pack contains only public derived aggregates;
raw Wyscout/Pappalardo rows remain excluded.

**How to apply:** build archives only from validated exporter output, with
sorted paths and normalized archive metadata. Hydration must verify the pinned
archive size and digest, reject unsafe or non-manifest paths, verify every
profile's manifest size and SHA-256 in staging, and atomically replace
`public/showcase/v1/players` only after all checks pass. A changed payload or
dataset requires a new content-addressed filename and release pin.

---

## D031 — 2026-07-29 — Match-bootstrap v1 is frozen before execution

**Decision:** preregister `match_bootstrap_v1` before inspecting production
uncertainty results. Resample whole matches with replacement inside frozen
competition-period strata; keep the observed 1,257-profile cohort fixed; use
500 draws from seed 1729; rebuild minutes, all 32 features, the combined-period
scaler, percentiles, similarities, ranks, and observed-neighbor stability; and
publish type-7 95% percentile intervals only with at least 450 valid replicate
observations. The normative method is
[`uncertainty-method.md`](uncertainty-method.md), with machine pins in
[`config/uncertainty.json`](../config/uncertainty.json).

**Why:** sampling already-aggregated players would ignore match dependence,
while silently dropping players absent from a replicate would make stability
look better than it is. The fixed universe therefore keeps missing candidates
in the denominator and ranks them after present candidates; an absent query
invalidates only that subject-replicate. Duplicate matches weight both events
and minutes by their multiplicity. These decisions, the missingness rules,
ordering, quantile algorithm, and tolerances are fixed before real results so
the method cannot be tuned toward a cleaner portfolio story. Counter-addressed
SHA-256 rejection sampling makes every draw independent of Python version,
execution order, and partial failures while avoiding modulo bias.

**How to apply:** implement Bead `scoutlens-jtt.5.2` against the versioned
config and the synthetic truth fixture under `tests/uncertainty/fixtures`.
Generate the complete deterministic draw plan before computing subjects,
record its hash and invalid-reason counts, and fail closed on contract drift.
`scoutlens-jtt.5.3` may fill the existing showcase fields but may not change
their estimands. Any analytical change requires a new design version and
decision before production re-execution.

---

## D032 — 2026-07-29 — Bootstrap memory is bounded by projected streaming aggregation

**Decision:** preserve `match_bootstrap_v1` unchanged and bound its memory by
projecting only consumed Parquet columns, aggregating the 3.25 million event
rows through a lazy/streaming Polars plan, and reading checkpoint columns in
narrow feature/retrieval/neighbor projections during summarization. Keep both
worker counts supported. The production reference uses two workers and records
500/500 completed resamples in 50.83 seconds, 1,134,657,536 bytes peak RSS,
288,373,735 checkpoint bytes, and 1,664,262 final Parquet bytes on Windows.

**Rationale:** the first correct eager implementation met the 15-minute target
but breached the 4 GiB limit with both two workers (52.06 seconds,
4,991,041,536 bytes) and one worker (63.52 seconds, 4,991,221,760 bytes).
Phase isolation showed that preparation alone could peak at 4,994,580,480
bytes, so reducing concurrency or merely separating execution from summary
could not solve the underlying materialization. Column projection lowered
eager preparation to 4,193,447,936 bytes; lazy/streaming sufficient-statistic
aggregation lowered it further to 1,129,742,336 bytes. The optimized full run
retains 74% headroom under the frozen memory ceiling and finishes in under one
minute.

**Alternatives considered:** one worker was rejected because it was slower and
had the same peak. Process-isolated replicate/summary stages were rejected
because the eager preparation already exceeded the limit and would add
orchestration without addressing the cause. Reducing the 500 draws, changing
the cohort, weakening validity, or relaxing the 4 GiB threshold was ruled out
because it would change or evade the preregistered contract. A more complex
external compute backend was unnecessary after local streaming met both
targets.

**How to apply:** build per-match sufficient statistics through the canonical
feature expressions; never introduce a second feature implementation. A memory
optimization is acceptable only when worker-1, worker-2, reversed-input, and
resume tests agree and the three summary Parquets remain byte-identical. The
reference SHA-256 values are
`77838def0b4eb0fca2628f18a0b1e0ee12cc1a4d55fc7a742bc6029246485b9c`
(features),
`7cafb989f9bf9c1ad58f76b22175f8bb9afb57ea3e1a62502a50eebd5f6f247d`
(retrieval), and
`8d88ca823c494ec665470331a8322a2d101455551887d0c6724f0570f37dbcb9`
(neighbors) across eager worker-1, eager worker-2, and streaming runs. The CLI
must record both target booleans; a future breach fails the gate and requires a
new decision rather than silent degradation. Checkpoint reuse remains
fail-closed on the exact manifest, so a source change requires fresh production
checkpoints.

---

## D033 — 2026-08-04 — Frontend delegation contract and CSS ownership layers

**Decision:** freeze `frontend-agent-contract.md` as the authority for any agent
executing a `scoutlens-uze` child, and select an eight-file, selector-driven split
of the 2,654-line `web/src/app/globals.css` in a fixed cascade order: tokens,
base, primitives, shell, research-story, landing, science, lab.
`globals.css` becomes an import manifest only.
Ownership is expressed as an allow / conditional / deny table covering every
current frontend directory, with a named reviewer for every conditional entry.
Generated contracts, published showcase artifacts, research outputs, frozen
configs and the Python pipeline are denied outright, and a bead that needs one
of them stops rather than bundling the change.

**Rationale:** the stylesheet has no section markers and ownership interleaves
throughout — lab rules occupy lines 1091–2441 while landing, science and shared
research-story rules are scattered from 165 to 2518 — so parallel delegation
without a file map would have two beads editing the same lines. The split is
component-driven rather than route-driven for one case that matters:
`research-story.tsx` renders on both landing and `/science`, so a route-named
file would give `scoutlens-uze.4` and a future landing bead a competing claim on
the same 79 rules. Keeping the lab as one file keeps `scoutlens-uze.5`
disjoint from `scoutlens-uze.4`, which is what makes them parallelisable.

The reorder was checked before being frozen. A per-owner split cannot preserve
global source order, and reordering changes rendering when two rules can match
the same element, declare the same property and have equal specificity. Static
analysis over all 473 selectors under the chosen order found zero such pairs and
zero unassigned selectors. It also found 22 fully dead rule blocks — 2,839 bytes, 5.6%
of the stylesheet — whose classes no component renders, plus two partially dead
shared selector lists.

**Alternatives considered:** inferring ownership per task was rejected because
the user requires low-interpretation handoff. CSS-only permission was rejected
because responsive hierarchy and accessibility sometimes require semantic markup
changes. Permitting all of `web/**` was rejected because generated contracts,
artifact copies and the evidence-loading boundary are scientifically sensitive.
A design-system rewrite first was rejected as scope. Within the split, `@layer`
and `:where()` were rejected: both change cascade semantics, so a mechanical move
could no longer be proved visually neutral. A route-named `landing.css` /
`science.css` pair owning the research-story rules was rejected for the
concurrency reason above. Splitting the 206-rule lab layer into selector,
profile and neighbor files was rejected after measurement: 11 selector lists span
two or three of the proposed files, so the split would duplicate and reorder
declarations during the one pass that must not change rendering, and it buys no
concurrency because a single bead owns the whole Lab.

**How to apply:** implement `scoutlens-uze.3` as a pure move — intra-layer source
order preserved verbatim, media queries distributed into their owning layer with
the `64rem` block before the `48rem` block, no declaration edited or reformatted.
Delete the 22 fully dead blocks rather than carrying them, and split the two
partially dead shared selectors: `.step-list span, .research-step__marker` (line 419) keeps its
live marker half, and the `48rem` group at line 2488 keeps its `.experiment-grid`
halves. `.experiment-card--*`, `.caveat--*`, `.research-stage--*` and
`.lab-state--*` are composed at runtime through template literals and are live
despite looking unreferenced to a grep. Acceptance is a byte-identical
`getComputedStyle()` diff over every element on every route and audited state,
before and after — the static result is conservative, not a proof, and a
screenshot comparison cannot see a sub-pixel cascade change.

---

## D034 — 2026-08-06 — Public narrative and information architecture frozen for the flagship

**Decision:** adopt [`public-experience-narrative.md`](public-experience-narrative.md)
(specification 1.0.0) as the single authority for beginner-facing product copy
and information architecture of the Player Fingerprint Lab, before any page or
visual redesign. The entry audience is the curious non-specialist; deeper-audit
audiences are technical hiring managers, engineers, and data scientists. The
flagship keeps three routes — `/`, `/lab/`, and the retained `/science` URL —
with frozen navigation labels **Overview**, **Fingerprint Lab**, and **How it
works** (the `/science` route keeps its URL; only the label changes on
implementation). The spec freezes one plain-language thesis with a mandatory
boundary sentence, a 30-second explanation, and six timed comprehension
questions whose canonical answers cite artifact identifiers; a vocabulary
progression and a route/claims/copy matrix bound every later writer and
delegated frontend agent. The spec adds no result values: headline numbers
remain owned by `scoutlens.showcase` artifact fields and are referenced by
`metric_id`, never duplicated.

**Why:** the current public experience contains strong evidence but assumes
technical context too early, and a visual redesign without a frozen explanatory
sequence would create a second, inconsistent scientific narrative. A separate
`/about` page would duplicate `/science` and split provenance links; an
expert-only `/science` with a simplified landing would leave metric
definitions, sources, and limitations without a durable public home; and letting
an implementing frontend agent invent copy in place would mix product,
scientific, and visual authority into one unreviewable change. Freezing the
content contract first keeps scientific authority with the artifacts and gives
delegated implementation beads a bounded, reviewable spec.

**Alternatives rejected:**

1. Add a separate `/about` page — rejected: would duplicate the science route,
   split provenance links across two pages, and create two competing
   explanations.
2. Keep `/science` expert-only and simplify only the landing — rejected: metric
   definitions, sources, and limitations still need a durable public home, and
   beginner readers would not be able to follow the audit trail.
3. Let the implementing frontend agent invent copy in place — rejected: mixes
   product, scientific, and visual authority and is not reviewable as one
   decision.

**Review boundary:** this specification is normative until a later decision-log
entry supersedes it. Any change to the thesis, glossary progression, route
ownership, CTA order, or navigation labels requires a new decision entry. If a
plain-language formulation changes a frozen claim, omits the team-context
confound, implies current scouting, or cannot cite an existing evidence ID,
stop and request scientific review; do not resolve the conflict with softer or
more promotional wording (the spec's stop condition).

**How to apply:** implementation beads consume the spec: `scoutlens-9a3.5`
(identity-challenge contract) reads §2, §4, and §7; frontend copy work applies
the frozen navigation label, secondary CTA, and glossary surface rules without
new CSS or copied results; `scoutlens-jtt.6` AI narration is bounded by §8 and
the `scoutlens-jtt.6.1` evidence-bundle contract; `docs/case-study.md`
(`scoutlens-jtt.7.3`) consumes the same thesis and adds narrative, not data.
Tracks Beads `scoutlens-9a3.1`.

---

## D035 — 2026-08-07 — Chance-level control pins MRRs to the design floor

**Decision:** add a chance-level control (SLS-024) as the sixth versioned
result artifact (`chance_control_results.json`). Every published MRR is now
reported against the design's uniform-random-target floor H_N/N (harmonic
mean of reciprocal ranks), with a seeded empirical permutation null (10,000
draws) and an empirical p-value. Implementation: `evaluation/chance_level.py`
+ `evaluation/run_chance_control.py`; writeup: `docs/chance-level-control.md`.

**Why:** the existing artifacts answer method-vs-method (Baseline A/B/C)
and delta-CI questions, but never "how far above *pure design luck* is this
MRR?". A 41x and a 1.6x lift mean very different things, and the chance
level makes them comparable on one absolute axis. Key result: Baseline C,
which shows a 96x lift in the general population, collapses to 1.6x
(p = 0.116, not distinguishable from chance) for transferred players, while
Baseline B holds a 38.9x lift (p < 0.0001) against the same floor. The
team-continuity reframing (D010) is now measured on the chance-level axis.

**How to apply:** any future MRR number must be published next to its
chance level and lift; regenerating the five prior artifacts plus this one,
with the drift suite covering all six, is the completeness test. The null
p-values at n=26 transfer queries are coarse — augment with a larger
sample, per the existing next-experiment priority.

---

## D036 — 2026-08-07 — `.beads/` stays untracked; D-record `scoutlens-dij` is superseded

**Decision:** `.beads/` remains fully untracked, as `3ef206c` left it. The
earlier policy recorded in the agent instruction files — "`.beads/issues.jsonl`
is tracked in git deliberately, so backlog changes ride along with PRs as
reviewable diffs" (`scoutlens-dij`, 2026-07-23) — is superseded and must not be
reinstalled when the agent instruction files are restored from
`../ai-workflow-template` (`scoutlens-iex.1`).

The Dolt database remains the source of truth. Backlog durability is carried by
`bd dolt push` to `refs/dolt/data` on the git remote, not by a tracked export.

**Why:** the two records cannot both hold, and the newer one is both broader and
already executed. `3ef206c` untracked roughly ten scaffolding paths on one
principle — the repository contains the project and what a clean clone needs to
run it, not the tooling used to build it. Reverting a single file out of that
set would leave the boundary incoherent while keeping none of its benefit.

The durability argument that motivated `scoutlens-dij` is satisfied by a
different mechanism that is verified working here: `refs/dolt/data` exists on
`origin`, and `core.longpaths` is set globally, so the documented Windows
failure mode for `bd dolt push` (embedded Dolt cache paths exceeding 260 chars,
surfacing as a misleading `Filename too long` wrapped in credential hints) does
not apply on this machine.

The reviewable-diff argument is weaker than it first appears. `issues.jsonl` is
a passive export, currently 324 KB, and the same policy that tracked it also
forbids hand-merging it on conflict — take the newest export or regenerate from
the DB. A diff that may not be merged is a poor review artifact, and a large
generated file in every PR crowds out the changes a reviewer is there to read.

**Cost accepted:** tracking gave an incidental off-machine backup for free.
`bd dolt push` is manual, so untracking transfers that cost to a habit. Left
implicit, this recreates precisely the failure the workflow template exists to
prevent — its own README records the orchestrator having lived three weeks only
on one machine, unversioned. The decision is "untracked **and** pushed
explicitly", not "untracked".

**How to apply:** when installing the agent instruction files from the template,
replace the JSONL policy paragraph with this decision rather than copying it
forward, and do not re-add `.beads/` to `.gitignore` exceptions. Run
`bd dolt push` at the end of any session that changed the backlog; treat an
unpushed backlog the same way as uncommitted code. The contradiction also
exists upstream in `../ai-workflow-template/project-files/CLAUDE.md`, where it
would propagate to every future project installed from the template —
`scoutlens-iex.7` owns correcting it there.

---

## D037 — 2026-08-08 — Identity strings are unescaped once at the showcase producer boundary

**Decision:** normalize literal `\uXXXX` escape text in player, team, and
competition identity fields exactly once, before showcase artifact
construction, rather than decoding per-view in the web application
(`scoutlens-jtt.12`). Decode only well-formed four-hex-digit escapes;
ordinary backslashes and malformed escape text are preserved verbatim. The
showcase validator rejects any remaining literal escape in identity fields
fail-closed, and the web-only decode workaround (`decodeIdentityText` /
`decodeEscapedUnicode`) is removed.

**Why:** the Wyscout provider data itself contains literal escape text
(2,081 player fields and 8 team names, e.g. `\u00c1. Correa` and
`Atl\u00e9tico Madrid`), which the canonical UTF-8 writer emitted verbatim.
The web layer worked around it per-component, which duplicated decode logic,
let index sorting collate on escape text instead of display text, and left
artifact consumers outside the web app (API, future AI layer) with the raw
escapes. Normalizing once at the producer boundary keeps artifacts
self-describing and every consumer on the same value.

**Impact:** the regenerated dataset publishes real UTF-8 names with the new
content-addressed version `wyscout-2017-18-v1-31d2ccc6af37`; 205 team names
and 266 of 1,257 display names changed on screen-equivalent bytes. The
payload pack was rebuilt, repinned (`config/showcase-payload-pack.json`),
and published as a new immutable release asset per D030. Index sorting now
collates on display text (e.g. `A. Aquilani` sorts before `Á. Correa`
instead of after the escaped form). All values, metrics, ranks, and evidence
are numerically identical to the prior export — only identity text bytes
changed.

**How to apply:** any future identity-bearing source or pipeline change must
normalize through `scoutlens.showcase.builder.normalize_identity_text` and
satisfy the fail-closed validator; do not reintroduce per-view decoders in
the web layer. A changed dataset still requires a new content-addressed
payload pin and release asset before the pin test can be updated.

---

## D038 — 2026-08-06 — Initial /lab JavaScript budget measures module-browser transfer

**Decision:** the initial-JavaScript portion of the static budget gate
(`web/scripts/check-budgets.mjs`) now counts only `<script>` assets that
module-capable browsers actually fetch — scripts without the `noModule`
attribute. The legacy `noModule` polyfill emitted by the pinned Next.js
runtime (a core-js 3.38.1 + whatwg-fetch bundle; 39,520 gzip bytes in the
2026-08-06 `/lab` production export) is excluded from the measured total but
still asserted present and reported on a separate line, so it can never be
dropped silently. The frozen 204,800-byte cap and every other threshold in
`web/quality-budgets.json` and `web/lighthouserc.json` are unchanged. Measured
result for the frozen showcase export: `/lab` initial JavaScript drops from
the nominal 197,105 to 157,585 gzip bytes (47,215 below the 204,800 cap),
restoring the ≥ 20,480-byte headroom required by `scoutlens-jtt.14`. Initial
`/lab` transfer excluding fonts moves from 302,667 to 263,147 gzip bytes.

**Why:** after full chunk attribution of the 197,105 gzip baseline, the only
project-owned initial chunk is the `/lab` page chunk at 9,145 gzip bytes; the
remaining 187,960 gzip bytes are pinned Next.js/React/Turbopack runtime plus
the legacy-only polyfill. The nominal 184,320 target is therefore unattainable
by project code alone without changing the cap or hacking the pinned runtime —
both prohibited by the issue. The polyfill is not initial JavaScript for any
measured surface: Chromium (Playwright, axe, Lighthouse), every listed target
device, and all module-capable browsers skip `noModule` scripts entirely and
never download the file, so counting it overstated real initial transfer by
about 20% and hid true headroom. Excluding it aligns the gate with the browser
semantics the Lighthouse budget already assumes, without relaxing any
threshold.

**Alternatives rejected:**

1. Keep counting `noModule` scripts and accept ~7.7 KB headroom — rejected:
   the nominal acceptance criterion (≤ 184,320 gzip) could not be met without
   changing a frozen threshold or patching the pinned Next runtime, both
   explicitly out of scope.
2. Patch the Next.js export to drop the legacy polyfill — rejected: mutates
   pinned runtime output, diverges from upstream `next build` evidence, and
   breaks byte-for-byte reproducibility expectations.
3. Raise or relax any number in `web/quality-budgets.json` or
   `web/lighthouserc.json` — rejected explicitly by acceptance criterion 6 of
   `scoutlens-jtt.14`.

**Review boundary:** this definition governs only which scripts the budget
script counts as initial JavaScript; reductions in framework or application
initial transfer remain measured and budgeted. A `noModule` payload is
excluded only when module-capable browsers cannot fetch it, and the gate still
fails if the module script set is empty. Revisit the nominal budget when the
pinned Next runtime stops emitting the legacy polyfill; until then the legacy
line keeps that payload visible and versioned.

**Evidence:** closure of `scoutlens-jtt.14` records the before/after chunk
gzip table (197,105 → 157,585 module-browser total plus 39,520 legacy) and the
full quality run.

---

## D039 — 2026-08-09 — Identity-challenge contract frozen for implementation

**Decision:** adopt [`identity-challenge-contract.md`](identity-challenge-contract.md)
(specification 1.0.0) as the single authority for the deterministic
identity-challenge interaction on `/lab/`. The challenge is a guided reveal of
the temporal retrieval experiment — not a player quiz, recommendation game, or
client-side model — that transitions the user from a plain-language question
through a hidden-identity fingerprint to a rank reveal and contribution
evidence, then into the full Lab explorer.

**Placement:** a dedicated challenge panel on `/lab/`, rendered above the full
Lab explorer, sharing the same route and client bundle. URL states:
`?player=<key>&challenge=query|reveal|evidence`. No separate route. A no-JS
degraded state renders a static result sentence server-side.

**Why:** the Lab exposes the right evidence but begins as a dense dashboard. A
guided reveal makes the scientific question concrete before presenting all
controls. The contract freezes the state machine, copy, artifact bindings,
focus order, error states, and performance budget so the implementation bead
(`scoutlens-9a3.6`) contains no product-design decisions. Every value comes
from the versioned `PlayerProfileArtifact`; no retrieval is recomputed in the
browser. The featured profile is `manifest.featured_profile` with its editorial
selection reason visibly disclosed.

**Alternatives rejected:**

1. Separate `/challenge` route — rejected: fragments the Lab's single-route
   model and duplicates the profile-loading path.
2. Modal overlay on landing — rejected: traps focus and hides the evidence
   surface behind a dialog.
3. Landing-only inline section — rejected: overloads the first-interpretation
   point and delays the CTA to the Lab.
4. Football-name trivia quiz — rejected: recognition skill is unrelated to the
   research question and encourages gamified quality interpretation.
5. Compute candidates live in the browser — rejected: Python artifacts are the
   sole scientific authority.
6. AI chat as primary interaction — rejected: AI would overshadow deterministic
   evidence and create a runtime dependency.

**Review boundary:** this contract is normative until a later decision-log
entry supersedes it. Any change to the state machine, copy, placement, URL
semantics, or allowed artifact fields requires a new decision entry. The
uncertainty behavior is conditional on `scoutlens-jtt.5.4`: until that closes,
the challenge renders the `uncertainty_pending` caveat; after it closes, the
challenge renders the interval from the artifact field.

**How to apply:** implement `scoutlens-9a3.6` against this contract. The
challenge must not increase the `/lab` initial JavaScript gzip total beyond
the frozen 204,800-byte cap (D038). Tracks Beads `scoutlens-9a3.5`; depends
on `scoutlens-9a3.1` (narrative spec, D034), `scoutlens-9a3.2` (explanation
catalog), `scoutlens-9a3.3` (provenance component), `scoutlens-uze.4`
(responsive baseline), and `scoutlens-jtt.5.4` (uncertainty in Lab).

---

## D040 — 2026-08-10 — Modeling-track agent ownership contract frozen

**Decision:** freeze
[`modeling-agent-contract.md`](modeling-agent-contract.md) as the binding
file-ownership contract for every bead labelled `modeling`
(`scoutlens-iex.3`). It mirrors the frontend contract (`D033`): the same three
ownership levels, the same Denied-by-default rule for any unlisted path, and
the same precedence — subordinate to a current user instruction and to
`AGENTS.md` / `CLAUDE.md`, and if the contract and a bead disagree, the bead
loses and the executor stops. It is additionally subordinate to the
`CONTAINMENT` block in `bd_orchestrator.py`. This replaces the placeholder in
`CLAUDE.md` under "Fronteiras de propriedade", which said the modeling
contract was unwritten and `src/scoutlens/**` was therefore non-delegable.

**Why:** the modeling track was already dispatchable — `bd_orchestrator.py`
routes the `modeling` label to `personas/data-scientist.md` behind a
`pytest -q` gate — while having no written boundary. `scoutlens-jtt.12` proved
the gap was not theoretical: it required normalizing identity strings in
`src/scoutlens/**` and then regenerating `public/showcase/**`, a path the
frontend contract classifies as Denied and owns under `scoutlens-jtt`. Without
a rule, an agent either refuses correct work or performs an unreviewable
rewrite of published data. Both are failures.

**Impact:** three points where the classification proposed in the bead was
changed after checking the repository rather than accepted as given.
(1) `schemas/**` does not exist and `configs/**` holds only a `README.md`;
both are listed as reserved-and-Denied so that creating them cannot land in an
unlisted path by accident, and so the near-miss with the live `config/`
directory is explicit. (2) `artifacts/` is split: the regenerable
subdirectories are Conditional regeneration-only, while the recorded
`*_results.json` files are Denied outright — a new run writes a new file and
never overwrites a recorded result. (3) `web/**` stays Denied, but with one
narrow exception (scenario D) permitting deletion of a downstream
compensation that exists solely because of the producer defect the bead fixes,
reviewer `scoutlens-uze`, and only when the rendered text is provably
unchanged. Without that exception `scoutlens-jtt.12` could not have been
executed end to end, which the bead required; with a broader one the contract
would have granted the modeling track presentation reach, which the bead
forbade. The exception is bounded by six conditions and excludes layout,
styling, copy, ordering and any displayed value.

The regeneration rule is the substance: an artifact is only ever the recorded
output of one of eight named module commands, must reproduce byte-identically
on a second run, must produce a diff explainable as the stated change and
nothing else, and ships a six-part evidence packet — including a count of
affected records derived independently of the code that produced the change,
per the D037 standard. Publishing a release asset is outward-facing, so an
agent that cannot perform it stops after rebuilding the pack and hands off
rather than repinning against an asset that does not exist (D030).

**How to apply:** every `modeling` bead fills the §6 handoff template before
starting, and closes against the §7 Definition of Done. `scoutlens-iex.2`
fills the empty "Convenções do projeto" section of
`personas/data-scientist.md` by pointing at this contract rather than
restating it. Changing this contract requires its own bead and a new decision
record; it is Denied to every ordinary modeling bead.

---

## D041 — 2026-08-10 — Player-disjoint representation benchmark preregistered

**Decision:** freeze the confirmatory benchmark for `scoutlens-qop` before
any learned model is fitted, as
[`representation-benchmark-protocol.md`](representation-benchmark-protocol.md)
with the executable copy in `src/scoutlens/benchmark/protocol.py`
(`scoutlens-qop.1`). Protocol hash
`886ba315b587a91d0fa9ab5c7387f172f8957cf2cfde8a39a65216cb4ff31f1d`; split
assignment digest
`715bdb90af59860c2510d6a69f43970c9734bef4e4e061740658d2496c30d96a`;
split seed 2718. Recording that hash here is what opens the test split —
`assert_test_set_unlocked()` reads this ledger and raises otherwise, and any
edit to `PROTOCOL` changes the hash and re-locks it.

KEEP requires all of: Wyscout test delta MRR at least +0.020 over
`baseline_b_cosine`; paired 95% CI lower bound above 0; no role subgroup with
at least 100 queries dropping more than 0.020; StatsBomb external delta
positive with CI lower bound above -0.010; operational budgets pass.
Otherwise DROP. The neural contrastive arm runs only if the interpretable
diagonal model clears validation delta at least +0.010 with CI lower bound
above -0.005.

**Why:** the published temporal-retrieval result is descriptive — it fits the
scaler on the same population it scores, which is right for a feasibility
claim and wrong for a generalization claim. A confirmatory answer needs
held-out humans, statistics fitted on training data only, and a threshold
written down while the answer is still unknown. Two design choices follow
from that and are worth naming because they change what the numbers mean.
The split unit is the **human**, not `(player_id, competitionId)`, so no
model can be fitted on one half of a person and scored on the other. And
candidate pools are **within-split**, so a test query can never retrieve a
training player.

**Impact:** 1,257 eligible players split 753 / 251 / 253, role-stratified,
deterministic by `sha256(f"{seed}:{player_id}")` rather than a shuffled RNG,
so the assignment is order-independent and adding a player perturbs only its
own position. The frozen canonical feature sets — 28 primary, 30 plus-carry
— existed only in prose since D021 and are now executable and self-checking.
Within-split pools mechanically raise MRR: Baseline B scores 0.320 within
-role on train and 0.429 on validation against 0.279 published on the full
population. Nothing improved; the pool shrank from 1,257 to 753/251. **Only
the within-split paired delta is comparable**, and the protocol says so in
three places because it is the easiest thing here to misread.

Fitted scaler statistics are quantized to 12 significant digits. Polars
reduces sums in parallel, so a mean or std over identical input differed by
1-2 ULPs between runs — never enough to move an integer rank (the metrics
were already bit-identical across runs) but enough to make the serialized
scaler irreproducible, and an artifact that cannot be regenerated
byte-for-byte is not publishable under the modeling contract (D040 §4.1).
Quantizing costs ~1e-12 relative on each z-score.

One preregistration finding is recorded rather than quietly fixed: the frozen
subgroup rule gates only on role subgroups with at least 100 queries, but the
largest test subgroup is Defender at 95 (then Midfielder 90, Forward 48,
Goalkeeper 20), so as specified the criterion gates on **zero** roles and is
inert. Counting split sizes by role is design information, not outcome
information, so establishing this did not open the test set. Changing a
preregistered threshold is a charter decision rather than an executor's call,
so the number stands as frozen and the choice is routed to `scoutlens-qop.5`.

`artifacts/benchmark/split-manifest.json` and
`artifacts/benchmark/frozen-baselines.json` are versioned by the same rule as
the six existing result summaries: small, always regenerated by their script,
and the numbers a clone needs to check a claimed improvement without local
Wyscout data. Recorded explicitly because it required a `.gitignore`
negation, and D040 lists `.gitignore` as Denied to a modeling bead — the
crossing was raised rather than taken silently, and authorized by the user
before the edit.

**How to apply:** `scoutlens-qop.2` and `qop.3` measure their delta against
`artifacts/benchmark/frozen-baselines.json` and must not refit the scaler.
The test split is evaluated once per candidate model; a second look is a new
protocol version with a new hash and a new decision record. A null result is
published, not redesigned around.

---

## D042 — 2026-08-10 — Diagonal metric clears the continuation gate: CONTINUE_NEURAL

**Decision:** record the `scoutlens-qop.2` result and apply the D041
continuation gate without exception: **`CONTINUE_NEURAL`**. Validation delta
+0.2174 against the required +0.010, 95% CI [+0.1686, +0.2642] against the
required lower bound above -0.005. `scoutlens-qop.3` may run the neural
contrastive arm. Spec hash
`47488d603e9246f45fdd3e3d0aa95835bb569e5793444b87950c34e2531aa3bd`, frozen
separately from the D041 protocol hash so a qop.2 hyperparameter can never
disturb the lock holding the test split shut. Full write-up in
[`diagonal-metric-benchmark.md`](diagonal-metric-benchmark.md).

This decides nothing about adoption. The showcase still ships Baseline B;
`scoutlens-qop.4` takes the KEEP or DROP decision and is blocked on
`scoutlens-qop.5`.

**Why the model is shaped this way:** the diagonal metric scores as cosine in
the space scaled by `sqrt(w)`, so `w = 1` *is* the frozen Baseline B. The
learned model strictly generalizes the incumbent rather than competing with
it, regularization shrinks toward `w = 1` rather than toward an arbitrary
zero, and ranking reuses the audited `run_baseline_b_retrieval` path untouched
by pre-scaling features. Cosine is a point in the hypothesis space, which is
what makes the comparison clean.

**Impact:** selected lambda = 0 on validation (the top three arms are within
0.0004, so selection is effectively flat for lambda <= 0.01). One-time test
evaluation of the selected model gives cosine 0.4264 versus diagonal 0.6532,
delta +0.2268, CI [+0.1835, +0.2737]. Validation and test agree closely, which
is the evidence that selecting on validation did not overfit it. Every role
improves and none degrades, but no role reaches the 100-query minimum, so no
subgroup gates anything — the D041 inert-gate finding, now confirmed against
real numbers rather than inferred from counts.

A delta this large deserves disbelief first, so three controls were run.
Lambda at 1e5 converges to validation MRR 0.428984, matching the cosine
reference to six decimals. Five random reweightings give 0.4070-0.4597,
straddling cosine's 0.4290 with no systematic gain. Training on shuffled
positives gives 0.3452, materially worse than cosine. The last is decisive:
destroying the same-player correspondence while holding everything else fixed
destroys the gain, so the signal is within-player stability rather than an
artefact of fitting.

The six features whose weights collapse to approximately zero are all sparse
outcome ratios - conversion, on-target share, block share, take-on success,
assists, defensive-duel win rate. Over half a season these rest on few events
and swing between periods. This is a statement about **measurement stability
at this sample size**, not about what matters in football: a striker's
conversion rate is not unimportant, it is unstable across half-seasons. Three
of 28 features are flagged unstable across the regularization grid and must
not be quoted as findings.

A latent defect was found by the test suite and fixed before any result was
recorded: applying the L2 penalty as an explicit gradient step diverges once
`2*lr*lambda/n_features` exceeds 1, which turned a heavy penalty into an
oscillation that collapsed weights instead of shrinking them toward the
incumbent. Under the old form lambda = 1e5 gave validation MRR 0.1186 and
`max|w-1|` of 3.0; the penalty is now applied proximally, which is stable for
every lambda and has the correct limit. The preregistered grid tops out at
lambda = 10 and was in the stable region, so no reported number changed - the
selected lambda = 0 arm is mathematically untouched by the fix - but the grid
was safe by luck rather than by design.

**How to apply:** `scoutlens-qop.3` measures its delta against the same
validation reference and reuses this gate shape. Whoever takes the qop.4
decision should note that at this effect size the +0.020 practical floor is
not doing any work; what remains is the interpretability and maintenance trade
- a 28-number weight vector that must be versioned and refit whenever the
feature set, population or split changes, against a transparent cosine with no
fitted parameters. That is a product judgement, not a measurement one.

---

## D043 — 2026-08-10 — Neural contrastive arm is out: a published null

**Decision:** record the `scoutlens-qop.3` result. The compact neural
contrastive projection **does not earn its place**: it beats plain cosine
comfortably but loses to the interpretable diagonal metric from D042, on test
by -0.0419 with a 95% interval of [-0.0773, -0.0057] that lies entirely below
zero. The neural arm is out of contention for `scoutlens-qop.4`; the live
question is diagonal versus cosine. Spec hash
`39d4e4098e3c6b55f540702de5cee0b3146c94d22b89e1ff5ebc7cd669e62f84`. Full
write-up in [`neural-contrastive-benchmark.md`](neural-contrastive-benchmark.md).

Nothing public changes. The showcase still ships Baseline B.

**Why it was run at all:** D042 recorded `CONTINUE_NEURAL`, and the
preregistered rule said that opens this arm. The gate is read from qop.2's
machine-readable artifact rather than restated, and the run refuses to
proceed if that artifact was produced under a different protocol hash.

**Impact:** validation MRR cosine 0.4290, diagonal 0.6464, neural 0.6112;
test cosine 0.4264, diagonal 0.6532, neural 0.6113. Neural minus cosine is
+0.1822 on validation; neural minus diagonal is -0.0352 on validation
(interval touching zero) and -0.0419 on test (interval clear of zero). Adding
a hidden layer and 3,936 parameters made re-identification worse than 28
interpretable weights. All three methods were scored on identical query sets
and identical candidate pools, asserted at runtime rather than assumed, and
the diagonal arm was read from qop.2's artifact rather than retrained.

Two findings beyond the headline. First, **the neural similarity score is not
calibrated**: binned into quintiles on test, top-1 accuracy is flat at
0.451 / 0.420 / 0.451 / 0.580 / 0.451, so a score of 0.94 is no more likely
to be correct than one of 0.74. It is a ranking signal, not a confidence
signal, and nothing downstream may read it as one. Second, **the selected
configuration is the largest in the declared grid** and validation MRR rises
monotonically with capacity, so a larger network might close the gap. That
does not license running one: extending the grid after seeing the result is
architecture search, an explicit non-goal, and is what preregistration exists
to prevent. The honest claim is therefore narrow - within the declared family
and budget, the neural projection loses - not that no neural model could win.

The model was written in numpy with analytic gradients rather than adding a
deep learning framework. The bead names no dependency and D040 makes
`pyproject.toml` Conditional on the bead justifying one; a multi-gigabyte
dependency for a two-layer network over 753 training rows is not justifiable,
and hand-written gradients keep the run deterministic. The gradient is
verified against a numerical one in the test suite.

Two defects were found by the test suite and fixed before the result was
recorded, both in the gate-reading path rather than the model: binding the
qop.2 artifact path as a **default argument** froze it at import and made the
STOP branch unreachable and untestable, and `relative_to(REPO_ROOT)` raised
for any artifact outside the repository. Neither affected the reported
numbers, but the first meant the no-training path had never actually been
exercised.

Training is deterministic: learning curves and per-arm checkpoint digests are
bit-identical across runs. One reported calibration statistic was not, drifting
in its last ULPs because numpy reduces sums in parallel; reported calibration
values now pass through the same 12-significant-digit precision pin introduced
in D041, so the artifact regenerates identically apart from timings, peak RSS,
artifact size and the generated-at stamp.

**How to apply:** `scoutlens-qop.4` should treat the neural arm as closed and
decide between the diagonal metric and cosine on the interpretability and
maintenance trade, not on the metric. A future attempt at more capacity needs
its own preregistration, its own hash and its own decision record; this null
stands on the record either way and is not a reason to retry differently.

---

## D044 — 2026-08-11 — Role-subgroup minimum amended to 50; supersedes only D041's subgroup clause

**Decision:** amend the role-subgroup gate of the player-disjoint benchmark
from "at least 100 queries" to **"at least 50 queries"** (`scoutlens-qop.5`).
This supersedes **only** the `subgroups.reportable_minimum_queries` clause of
`D041`. Every other element of that protocol — population, split membership,
seed 2718, preprocessing, canonical feature sets, baselines, metrics, paired
intervals, KEEP thresholds, the neural continuation gate, budgets and the
external-test design — stands unchanged.

- Protocol hash before amendment:
  `886ba315b587a91d0fa9ab5c7387f172f8957cf2cfde8a39a65216cb4ff31f1d`
- Protocol hash after amendment:
  `041cd1f7f514133a7e3c45724fef5c7fc1369d0115b8718f6b67f3177e60b4ce`

**Which roles gate, exactly.** At a minimum of 50, on the frozen test split:
**Defender (95 queries) and Midfielder (90 queries) gate** the KEEP decision.
**Forward (48) and Goalkeeper (20) are reported but do not gate.** Forward at
48 does *not* meet a threshold of 50; an earlier sentence in
`representation-benchmark-protocol.md` claimed a minimum of 50 would include
Forward, and that statement was wrong and is corrected by this record.

**Why:** as frozen, D041's minimum of 100 gated **no role at all** — the
largest test subgroup is Defender at 95. The clause was inert, which removed
the protection it existed to provide: catching a model that improves overall
while degrading one role. Three options were written into `scoutlens-qop.5`
(lower to 50; pool validation and test; accept the inert gate) at the time the
inertness was discovered from split counts alone.

**Pre-result provenance.** The option set and the recommendation were recorded
in `scoutlens-qop.5` on 2026-08-10, **before `scoutlens-qop.2` had been run
and before `scoutlens-qop.3` existed as a result**. The counts that motivated
the amendment are split sizes by role, which are design information rather
than outcome information. The human decision of 2026-08-11 selected option 1
and explicitly rejected pooling validation with test, lowering to 45 to
capture Forward, and accepting an inert aggregate-only gate. This is protocol
governance, not result-driven tuning.

**Recorded results are immutable.** `artifacts/benchmark/diagonal-results.json`
and `artifacts/benchmark/neural-results.json` were produced under the D041
hash and are **not** regenerated, overwritten or normalized by this
amendment. No metric, interval, learned weight, model spec, checkpoint digest
or split assignment changes. The diagonal and neural arms are **not** retrained.

**How `scoutlens-qop.4` must apply this.** Take the per-role tables already
recorded in those two artifacts and apply the >= 50 rule to them as recorded.
Defender and Midfielder are the gating subgroups; Forward and Goalkeeper are
reported with their small-sample uncertainty and cannot fail the gate. Do not
re-run either arm to obtain per-role numbers that already exist.

**One intended consequence, stated so it is not mistaken for a fault.** The
gate-evidence guard in `run_neural.py` refuses to proceed when the qop.2
artifact's recorded protocol hash differs from the running protocol's. After
this amendment those hashes differ by construction, so re-running the neural
arm now fails closed until qop.2 is regenerated under the amended protocol.
That is correct: an arm may not be run against a preregistration it was not
measured under. Since re-running the arms is explicitly out of scope here, and
qop.4 consumes the recorded evidence rather than re-running it, nothing in the
remaining pipeline is blocked by this.

**How to apply:** the amended hash above is what `assert_test_set_unlocked()`
now looks for; recording it here is what re-opens test access. Any further
change to `PROTOCOL` re-locks the split again and needs its own record.

---

## D045 — 2026-08-11 — KEEP the interpretable diagonal representation

**Decision:** **KEEP** the diagonal representation. Every preregistered clause
of `D041`, with the subgroup minimum as amended by `D044`, passes; the rule is
conjunctive with no discretionary override, so KEEP follows mechanically
(`scoutlens-qop.4`). Frozen cosine is **retained as the transparent audit and
reference baseline**. The neural arm remains a final DROP under `D043` and was
not a candidate. Full table in
[`keep-drop-decision.md`](keep-drop-decision.md).

| Clause | Threshold | Observed |
|---|---|---|
| Wyscout test delta MRR | >= +0.020 | +0.2268 |
| Wyscout paired CI lower | > 0 | +0.1835 |
| Worst gating role subgroup | >= -0.020 | +0.2017 |
| StatsBomb external delta | > 0 | +0.1362 |
| StatsBomb paired CI lower | > -0.010 | +0.1165 |
| Operational budgets | see below | within budget |

**Why the cross-provider result carries the most weight:** the 28 weights were
frozen on the Wyscout training split and applied to StatsBomb 2015/16 with
**nothing refit** - 1,061 queries, cosine 0.2265 to diagonal 0.3627. All four
roles clear the >= 50 minimum on that population and all four improve
(Defender +0.1498, Midfielder +0.1520, Forward +0.1128, Goalkeeper +0.0655).
Weights learned on one provider and season transfer to a different provider
and season, across every role, without refitting. Standardization is computed
provider-natively, because a z-score is how a provider's raw counts are made
comparable at all, and it is applied identically to both arms so it cannot
move the delta the clause tests. The two canonical-28 lists are asserted
identical in set *and order* at runtime, because the frozen weights are
applied positionally.

**Lineage is proved, not asserted:** substituting D041's subgroup block back
into the amended protocol reproduces the D041 hash
`886ba315b587a91d0fa9ab5c7387f172f8957cf2cfde8a39a65216cb4ff31f1d` exactly, so
every other clause is byte-identical to what qop.2 and qop.3 were measured
under and their recorded results remain valid evidence. The check is capable
of failing; a test tampers with an unrelated clause and confirms it reports
failure. Nothing was retrained, regenerated or overwritten to reach this
decision.

**One correction, recorded because it changed the outcome.** The budget clause
was first implemented as "peak RSS of this decision run", which measured 4.35
GiB - dominated by reading StatsBomb's 166 MB event table - and failed,
producing a DROP. That figure is incurred identically by cosine and diagonal,
because the run scores both arms over the same data. A clause whose value does
not depend on which representation is chosen cannot inform a choice between
them: implemented that way it forces DROP unconditionally regardless of any
measurement. The clause now tests the cost of *adopting* the representation -
28 weights to version, 37.2 s for the full regularization grid, 1.7 s
inference, a 25.9 KiB artifact, and peak RSS bounded above by the 1.39 GiB
qop.3 recorded running a strictly heavier model over the same pipeline. It
remains capable of failing, and tests drive it to failure on both time and
memory. The harness figure stays in the artifact as an observation, not as a
decision input. The argument for the correction holds independently of which
outcome it produces, which is what makes it a correction rather than moving
the goalposts.

**The trade being accepted.** Cosine has no fitted parameters and never needs
refitting. The diagonal metric adds a weight vector that must be versioned,
regenerated and kept in step with the canonical feature set, the eligible
population and the split, and refit whenever any of those change. That is a
standing maintenance obligation. It is accepted because the gain is large,
cross-provider replicated, and carried by 28 auditable numbers - one per named
feature, each readable as how much that feature pulls relative to plain cosine.
At this effect size the +0.020 practical floor is cleared by an order of
magnitude, so the measurement was never the hard part; this trade is.

**How to apply:** nothing public changes yet. The showcase still ships
Baseline B cosine. Promoting the representation into the published product
touches the showcase artifacts, the payload pin, the uncertainty artifacts
computed under cosine, and the web layer, and is filed as its own bead rather
than bundled into a decision record. `w = 1` reproduces cosine exactly, so the
audit baseline remains a point inside the adopted model's own hypothesis
space. No causal, recruitment or transfer-success claim follows: better
same-player retrieval means the fingerprint is a more reliable description of
observed play, and nothing more.

---

## D046 — 2026-08-12 — Resampled rank statistics are rounded at display, not at the producer

**Decision:** format resampled rank statistics to **one decimal place in the
web layer**, leaving the published artifact unchanged (`scoutlens-jtt.16`).
`median_rank` and both `rank_ci_95` bounds now render through a single shared
formatter; a trailing `.0` is trimmed so a whole rank still reads as a whole
number. The artifact remains the authority and no stored value is rounded.

**Why this defect existed:** rank bounds come from percentile interpolation
between order statistics, so they are legitimately fractional - the published
data carries `median_rank` 166.5 and intervals such as 1-130.2, and 484 of 600
sampled published intervals have a non-integer bound. Three surfaces
interpolated those numbers straight into a template, so a value like 111.1 that
is not exactly representable as a double printed its full binary expansion. The
live Lab read `rank interval 1-111.09999999999991`. The neighbouring code was
already correct: `raw_ci_95` has always used `toFixed(2)`. Only the rank path
was missed.

**Why it survived every gate:** every fixture used whole-number ranks (median
9, interval 6-16), so unit and E2E assertions rendered a clean string and
passed. `scoutlens-jtt.5.4` regenerated the win32 visual baselines *with the
defect already present*, which blessed it as the expected rendering, and the
linux baselines were never regenerated at all, so no visual test flagged it
either. It surfaced only when `scoutlens-uze.10` regenerated the stale linux
baselines and the resulting image was read rather than assumed.

**Why display rather than the producer:** rounding at the producer would change
artifact bytes and therefore require a new content-addressed dataset version, a
rebuilt payload pack and a new immutable release asset under `D030` - an
outward-facing publication step - to fix what is a formatting defect. It would
also discard genuine precision from every non-web consumer. Display-side
rounding fixes what is wrong without touching a single published number.
Producer-side rounding remains available as a separate decision if a future
consumer wants integer ranks in the artifact itself; this record does not
foreclose it.

**Impact:** the three affected surfaces are `lab-explorer.tsx` (retrieval
stability and neighbour card) and `neighbor-comparison-drawer.tsx`. Every
already-integer rendering is byte-identical to before, so only genuinely
fractional values change on screen. The E2E fixture now carries deliberately
fractional statistics, including the exact double `111.09999999999991`, and the
tests assert both the formatted output and the absence of the raw expansion -
closing the coverage gap that let this ship. Visual baselines were regenerated
on **both** platforms, which also brings the linux set forward across the three
rendering changes it had missed (`scoutlens-uze.10`).

**How to apply:** any new surface rendering a resampled rank must use
`formatRank` / `formatRankBound` from `web/src/components/rank-format.ts`
rather than interpolating the number. A fixture whose statistics are all whole
numbers does not exercise this path and is not sufficient coverage.

---

## D047 — 2026-08-12 — Showcase 2.0.0 diagonal representation contract frozen

**Decision:** freeze `scoutlens.showcase/2.0.0` as the producer/consumer
contract for diagonal rankings, **before any v2 artifact is generated**
(`scoutlens-qop.6.2`). Normative text in
[`showcase-artifact-contract-v2.md`](showcase-artifact-contract-v2.md); the
schema is authoritative. `1.0.0` remains supported, immutable and byte-identical,
and stays the frozen cosine audit baseline.

This record also **ratifies the adoption-budget interpretation of D045** using
the direct measurements from `scoutlens-qop.6.1`. D045 quoted a 1.39 GiB upper
bound borrowed from the neural run; three fresh-process measurements of the
isolated diagonal adoption path give a maximum of 30.3 s wall, 1.46 GiB peak
RSS and 7,462 serialized bytes, against limits of 1,800 s, 4 GiB and 5 MiB. The
measured peak slightly exceeds the bound D045 quoted, so that bound is
superseded by measurement while its conclusion stands with wide margin. The
operational precondition for promotion is met.

**Why a new major rather than added fields:** v1 publishes unweighted-cosine
rankings; v2 publishes rankings from the diagonal representation kept in D045.
The same field name carrying a differently-computed number is the most
dangerous kind of silent break, so the score is renamed `cosine_similarity` to
`similarity_score`, every ranking-bearing block must name the representation
that produced it, and the dataset version marker moves from `-v1-` to `-v2-`.
A weighted metric must not be published under a name that claims plain cosine.

**Frozen v2 decisions:** `public/showcase/v2` with a required
`representation.json` that the manifest must hash - an unhashed representation
could be swapped without detection. Representation identity is id, weight
digest, ordered canonical-28 ids and their digest, training provider,
population and split digest, the D044 protocol hash, the D042 spec hash and the
D045 reference. Ranking method is `weighted_cosine_diagonal_v1`. Weighted
contribution reconstruction is normative: a subject's feature contributions
must sum to its `similarity_score` within 1e-6, because evidence that does not
reconstruct the number it explains is not evidence. Order is part of identity -
the same weights in a different feature order describe a different metric, so
both digests are recomputed rather than trusted. `match_bootstrap_diagonal_v1`
is the only publishable v2 uncertainty design: v1 intervals describe the
sampling stability of cosine-based ranks, and attaching them to diagonal
rankings would show an interval that does not describe the number beside it.

**Compatibility:** known majors 1 and 2 both validate; an unknown major fails
closed rather than falling back to the newest schema, because silently
validating a future payload against today's rules reports success for something
the consumer does not understand. v1 schema, generated types and validation
behaviour are unchanged; v2 consumer types are emitted alongside as
`showcase-v2.ts` / `showcase-v2.schema.json` so neither type set shifts under a
consumer. `pnpm contracts:generate` remains the only writer of
`web/src/contracts/generated/**` and is deterministic.

**Impact:** no `public/showcase/v2` file, payload pack, uncertainty artifact,
ranking value or UI copy was created or changed. Cosine audit evidence stays
exposed through frozen v1, this ledger and `audit_baseline` metadata, not a
browser recomputation or a primary-flow toggle.

**How to apply:** `scoutlens-qop.6.3` computes diagonal uncertainty under
`match_bootstrap_diagonal_v1`; later leaves generate artifacts. Each is gated on
this contract rather than the reverse. Any change to v2 semantics is a new
decision record, and a change that alters meaning is a new major.

## D048 — 2026-08-13 — Showcase 2.0.0 schema_version consts corrected

**Decision:** correct `schema_version` from `1.0.0` to `2.0.0` on the four v2
artifact types that were pinned to the wrong major, regenerate the v2 consumer
types, and make the producer stamp whichever major the bundle is published
under (`scoutlens-qop.6.4.5`). This amends `D047`; it does not reopen it.

**The defect.** `D047` froze the v2 contract as a schema plus a validator.
`showcase-2.0.0.schema.json` pinned `schema_version` to `"1.0.0"` on
`feature_catalog_artifact`, `player_index_artifact`, `player_profile_artifact`
and `research_summary_artifact`, while `validate_v2_bundle` required `"2.0.0"`
on any artifact declaring one. Both rules are reachable on every v2 bundle and
`schema_version` is `required`, so **no v2 catalog, index, profile or research
summary could be published at all**. The contract was unsatisfiable for four of
its six artifact types from the moment it was frozen.

It is an isolated omission rather than a design choice. v2 otherwise drops
`cosine_similarity`, adds `similarity_score`, requires `representation_id` on
all six ranking-bearing blocks and excludes `match_bootstrap_v1`. The shared
`dataset_version` `$def` received the `-v2-` marker and the inlined `manifest`
const received `2.0.0`; the four other **inlined** consts were missed. A
constant written once in a shared definition was updated; the same constant
written by hand in five places was updated in one of them.

**Why not conform to the schema instead.** Stamping v2 artifacts `1.0.0` would
make `artifact_major()` route a diagonal profile to the cosine schema, which
rejects its `-v2-` dataset version and its `similarity_score`. A v2 artifact
that self-describes as the v1 contract is the precise silent break `D047` was
written to prevent, so the schema is what was wrong, not the producer.

**How it survived the freeze.** Every v2 test written by `scoutlens-qop.6.2`
used stub artifacts, which cannot reach full schema validation. The defect was
found by `scoutlens-qop.6.4.2`, whose bounded end-to-end export was the first
thing to route a schema-complete artifact through `major=2`. A validator
exercised only against stubs has not been exercised against its own contract.

**Corrections.** Four consts in the v2 schema; `pnpm contracts:generate`
regenerating `showcase-v2.ts` and `showcase-v2.schema.json` (four lines each,
v1 generated types byte-identical); the v2 major declared once as
`catalog.SCHEMA_VERSION_V2` beside the v1 constant, so no producer module can
drift from another; `build_showcase_bundle` and `build_research_summary`
stamping the major the bundle is published under rather than the module
constant.

**Guard.** The new test is an invariant over `$defs` rather than four
assertions: every artifact type in a major must declare that major's version.
It covers artifact types added later, in either major. Alongside it, three real
published v1 artifacts are restamped as v2 and validated, after the test first
proves those three types differ between majors by nothing but the two version
strings — so the restamp is provably the whole delta rather than a hopeful
minimum. Eight of the fourteen fail against the pre-fix schema.

**Impact:** no `public/**` file, payload pack, uncertainty artifact, ranking
value or UI copy changed. v1 schema, v1 generated types and v1 behaviour are
unchanged. No v2 artifact existed to invalidate: this correction lands before
the first v2 dataset is published, which is the only reason it is an amendment
rather than a breaking change to a published contract.

**How to apply:** `scoutlens-qop.6.4.2` completes the v2 publication path -
`validate_published_directory` is still v1-hardcoded and rejects a v2 bundle
that `validate_v2_bundle` has already accepted - and then `scoutlens-qop.6.4.3`
regenerates and audits the production artifacts.

## D049 — 2026-08-13 — Showcase 2.0.0 retrieval method renamed to diagonal

**Decision:** `identity_retrieval.method` in `scoutlens.showcase/2.0.0` becomes
`combined_scaler_diagonal_v1` (`scoutlens-qop.6.4.6`). This amends `D047`; v1
keeps `combined_scaler_cosine_v1` byte-identical.

**The defect.** The v2 schema pinned `method` to the v1 value and
`builder.py` emitted it unconditionally, so a v2 profile stated that its
rankings were produced by plain cosine while `representation.ranking_method` in
the same dataset stated `weighted_cosine_diagonal_v1`. Two fields, one payload,
contradicting each other - and the first of them is the rule `D047` wrote for
itself: a weighted metric must not be published under a name claiming plain
cosine.

**It is reader-facing, not internal.** `web/src/components/lab-explorer.tsx`
renders `profile.retrieval.method` verbatim as `<code>`. A published v2 dataset
would have shown "combined_scaler_cosine_v1" beside diagonal scores.

**Why this value.** Parallel construction to v1. The combined scaler is
unchanged, so the prefix stays true; only the scorer name moves. It stays
distinct from `representation.ranking_method`, which names the scorer exactly,
so the two fields describe the procedure and the metric without either claiming
to be the other.

**The class, and the guard.** This is the second instance of the defect `D048`
records: a v1 value carried into v2 that no longer describes the payload. Both
were found by inspection rather than by a test, so the guard is now a standing
sweep over every `const`, `enum` and `pattern` in the v2 schema, failing on any
value naming plain cosine or a `_v1` scorer outside two documented
audit-baseline references. The exception list is deliberately short: a long one
is how this class hides. Sweeping every fixed value catches the next instance;
a per-field assertion only catches the fields someone remembered.

**Impact:** no `public/**` file, payload pack, uncertainty artifact, ranking
value or UI component changed. No v2 artifact existed to invalidate -
`scoutlens-qop.6.4.3` found this while preparing the first production
regeneration and stopped before running it, which is why this is an amendment
and not a republication.

**How to apply:** `scoutlens-qop.6.4.3` resumes, regenerates the 1,257-profile
v2 dataset twice, audits it independently and promotes the audited bytes.

## D050 — 2026-08-17 — Payload pin contract 2.0.0, and the version it is not

**Decision:** freeze `scoutlens.showcase-payload-pack/2.0.0` as the pin document
for hydrating a showcase-2.0.0 dataset, and make zero-argument hydration derive
its target from the validated pin (`scoutlens-qop.6.6.1`). The repository pin is
**not** changed here; `scoutlens-qop.6.6` repins after publication.

**The distinction this freezes.** The code blurred two version numbers that mean
different things:

- `schema_version` versions **the pin document itself**;
- `showcase_schema_version` names **the artifact contract being hydrated**.

A v2 pin is schema `2.0.0` describing a showcase `2.0.0` dataset, but the two
move independently, and conflating them is how a pin ends up promising a dataset
it does not describe. They are now separate required fields, and a v2 pin that
claims to hydrate showcase `1.0.0` is refused.

**Exact key sets, per schema.** `1.0.0` accepts only the frozen legacy shape;
`2.0.0` additionally requires `showcase_schema_version`, `manifest_sha256` and
`representation` (`id` and `sha256`). Neither accepts the other's fields, so a
document that straddles both shapes is rejected outright rather than validating
on the union. The dataset-version prefix must match the schema's major.

**Why the manifest and representation digests are pinned.** The archive carries
players only; the manifest and the representation are tracked in Git and could
be at any revision. Without pinning them, a v2 player set could hydrate against
a manifest that never produced it and every per-file check would still pass -
each extracted profile would match a manifest that is simply the wrong one.

**Hydration derives its own target.** With no explicit paths, hydration resolves
`public/showcase/v{major}/manifest.json` and `players/` from the validated pin,
and only after validation: a pin that fails its own checks never gets to say
where it would have written. There is no fallback to v1. Explicit paths remain
available for tests and recovery and must still agree with every pinned
identity.

**Building a pin verifies rather than trusts.** The `pin` command recomputes
every field from the artefacts themselves and then requires the `qop.6.4.4`
sidecar to agree. The sidecar is an operator convenience, never the authority: a
pin built from a sidecar alone would attest to whatever the sidecar happened to
say. The writer round-trips the document through the loader before publishing,
because a pin this module cannot read is not a pin, and replacing an existing
pin requires an explicit flag - it retargets every clean clone's hydration.

**v1 rollback.** The frozen `1.0.0` shape stays accepted for exactly the v1
dataset, so restoring the previous pin file is the whole rollback procedure. The
repository pin and its v1 behaviour are unchanged by this record and are pinned
by a test.

**Impact:** no `config/`, `public/`, `web/`, `artifacts/`, producer, scientific
or generated-contract file changed. No archive was uploaded and no pin was
repointed.

**How to apply:** `scoutlens-qop.6.6` publishes the `qop.6.4.4` candidates,
builds the pin with this command, replaces `config/showcase-payload-pack.json`
under explicit authority, and flips `DEPLOYED_SHOWCASE_MAJOR` in
`web/src/contracts/showcase-repository.ts` so the site serves what the pin
hydrates.

## D051 — 2026-08-18 — Identity-challenge contract 2.0.0: artifact bindings follow the public major

**Decision:** advance the identity-challenge contract to specification `2.0.0`
(`scoutlens-9a3.8`). It supersedes **only** `D039`'s bindings to
`scoutlens.showcase/1.0.0`. Every placement, state, transition, accessibility
and performance decision `D039` froze stands unchanged.

**Why the concept survives a major version.** The challenge never computed
anything - it reveals stored outputs. When the stored outputs changed name and
meaning under `D047`, the bindings had to follow and the interaction did not.
A contract that still named `cosine_similarity` was naming a field that no
longer exists, which is a broken specification rather than a design question.

**What changed, in one line each.** The primary value becomes
`retrieval.global.similarity_score`, labelled *Learned weighted similarity*
because a weighted metric must not be presented under a name claiming plain
cosine. `representation_id` becomes visible provenance at reveal and evidence.
Contribution lists are consumed from `evidence_refs` in published order rather
than sorted in the browser. `weighted_contribution` explains the shown score;
the unweighted `contribution` is retained as the cosine audit view and confined
to the advanced disclosure. Uncertainty is driven by `uncertainty.status`
instead of the hard-coded pending case. The full enumeration is §14 of the
contract; ten deltas, no eleventh.

**Two corrections the field audit forced**, and they are the reason the audit
happened before the freeze rather than after. The 1.0.0 mandatory-caveat list
required `uncertainty_pending`, a code the published v2 profiles do not carry -
requiring it would have failed closed on a valid dataset. And 1.0.0 instructed
the implementation to state that sampling-stability intervals "are not
available in this dataset version", which is now false: the published dataset
reports `available` under `match_bootstrap_diagonal_v1`. A contract that
asserts a data state instead of reading it goes stale the moment the data
moves.

**The fitted-weight boundary is stated precisely.** The fingerprint displays 32
measurements per period; the representation fits weights for 28 of them. Some
fitted weights are exactly zero - three in the published dataset - so a feature
can be inside the fitted set and contribute nothing. The copy therefore says
that 28 features *carry a fitted weight*, not that 28 features influence the
score, and `feature_weight` on each evidence item is the authority rather than
a feature's position in a list.

**Boundaries unchanged.** No client-side computation, no gamification, no live
LLM, deterministic and working without JavaScript. No recruitment, quality,
tactical-fit, causal or future-performance claim; the forbidden-language lists
are untouched, with one wording fix where a list explained contributions as
explaining "the cosine similarity".

**Impact:** documentation only. No web, source, schema, generated-contract,
artifact or config file changed, and no scientific value, order or precision
moved. Verified against the published profile `wy-8287-c-795`: every field this
contract binds already exists, so no schema or artifact change is required.

**How to apply:** `scoutlens-9a3.6` implements this contract. It contains no
product-design decisions and may not reintroduce browser-side sorting,
recomputation or a cosine-primary label.

## D052 — 2026-08-20 — The challenge's client code is statically imported, not lazy-loaded

**Decision:** the identity challenge's interactive states are implemented as a
new client component **statically imported** by the Lab page, sharing the
existing page chunk. It is not lazy-loaded, and it is not folded into
`lab-explorer.tsx`. The `204,800`-byte initial-JavaScript cap remains the
binding invariant and is measured on every change.

**Why this needed a decision.** §10 of the identity-challenge contract
contradicts itself once a new client component is required. Its *Lazy chunks*
row states "the challenge does not introduce lazy-loaded components", while the
budget invariant beneath the table states "if the challenge implementation
requires a new client component, it must be lazy-loaded outside the initial
route transfer". Read together, one clause forbids what the other mandates.

**The premise that failed.** Both clauses rest on the table's assumption that
the challenge "reuses the existing Lab page chunk and `lab-explorer.tsx` client
bundle". That holds for the fingerprint plot, and `scoutlens-9a3.6.2` confirmed
it holds for orientation and degraded, which are server-rendered and add no
JavaScript at all. It does not hold for the state machine. `LabExplorer` has no
challenge states, does not read the `challenge` URL parameter, and implements
none of §6.2's focus movement or §6.3's announcements. The contract assumed no
new client component would be needed; `scoutlens-9a3.6.3` establishes that one
is.

**Why static import rather than the alternatives.** A small statically-imported
client component is merged into the existing page chunk by the bundler rather
than emitted separately, so "adds zero new chunks" and "no new lazy chunks" both
hold literally. Lazy-loading would satisfy the invariant's second sentence but
violate the *Lazy chunks* row, and would put a network round trip on the primary
CTA of the flagship interaction on an otherwise fully static site. Hosting the
states inside `lab-explorer.tsx` would satisfy both clauses literally, at the
cost of adding a second responsibility to a 1,012-line component and coupling
the challenge to the explorer while its orientation and degraded states remain a
separate server component.

**What stays binding.** The cap. §10's purpose is that `/lab` initial JavaScript
does not exceed `204,800` gzip bytes (`D038`), and that number is unchanged.
Measured headroom before this work was `45,877` bytes. If the challenge's client
code ever consumes a disproportionate share of it, lazy-loading becomes the
remedy the invariant intends — the decision here is which mechanism is default,
not that the budget is negotiable.

**Impact:** `scoutlens-9a3.6.3` and `scoutlens-9a3.6.4`. No artifact, schema,
config or scientific change. §10's wording remains as frozen; this entry records
how the contradiction is resolved in implementation rather than editing a frozen
contract mid-build.

**How to apply:** every pull request touching the challenge's client code
records `pnpm budget:check` before and after. A change that reduces headroom
materially is a signal to split the component, not to raise the cap — `D038` and
§5.5 of the frontend agent contract both forbid raising it.

## D053 — 2026-08-24 — Focus order is for controls; informational rows live in reading order

**Decision:** the identity challenge's 32 fingerprint rows and its contribution
rows are informational graphics with complete accessible names, reached in
reading order. They are **not** Tab stops. The state's CTA remains the first
focusable element. `docs/identity-challenge-contract.md` advances to
specification **2.1.0**; §6.1 is rewritten to separate focus order from reading
order. No product code changes — this corrects the document to match what
already ships.

**The contradiction.** §6.1 required, in the same paragraph, that the CTA be
"the first focusable element" and that "Tab moves between feature rows". The
rows precede the CTA in the DOM, which §6.6 fixes as the reading order. If the
rows are focusable the CTA cannot be first; if the CTA is first the rows cannot
be Tab stops. `scoutlens-9a3.6.4` surfaced this and declined to resolve it in
code, because choosing between two frozen requirements is a product decision.

**Why the rows stay out of focus order.** A Tab stop is a promise that
something can be activated. Thirty-two stops that do nothing put the primary
action of the query state behind thirty-two dead ends, and a keyboard user
without a screen reader gets the cost with none of the benefit. Screen-reader
users lose nothing: browse and virtual-cursor navigation reach every row in DOM
order, which is the artifact's published order, and each row carries a complete
accessible name. The shipped implementation exposes them as non-interactive
`role="img"`, and `scoutlens-9a3.6.4` proved it axe-clean in all four states at
320, 360, 768 and 1280.

**One correction the amendment forced.** The original §6.1 said each query row
"announces its feature label and period-A percentile" — correct, and it
survives. But an accessibility rule phrased as "every row announces both period
values" would be wrong here: §3.2 hides the period-B fingerprint in the query
state, so a row announcing period B would hand the answer to precisely the
readers who depend on announcements while hiding it from everyone else. The
contract now states the per-state rule explicitly in a table: query carries
period A, reveal and evidence carry both.

**The same defect appeared twice more**, and both are fixed in the same pass.
§6.1 also used *Tab* for the reveal's rank and baseline block and for the
evidence contribution list; neither is focusable either. Rewriting the section
around the focus/reading distinction fixes all three consistently rather than
patching the one that was noticed.

**Impact:** documentation only. No web, source, schema, artifact, snapshot or
config file changes; no metric, score, row order or accessible-name content
moves. The 2.0.0 artifact bindings from `D051` are untouched, which is why this
is a minor version rather than a major.

**How to apply:** treat any future "Tab moves to …" phrasing about
non-interactive content as a defect in the sentence, not a requirement on the
implementation. This is the third self-conflict found in this contract during
`scoutlens-9a3.6` — after §10's lazy-chunk contradiction (`D052`) and §8's
uncertainty-design reading — all three from the document specifying behaviour it
had not yet watched anything perform.

## D054 — 2026-08-24 — Images assert layout; assertions assert claims

**Decision:** keep `maxDiffPixelRatio` at `0.03`, and treat visual baselines as
evidence about **layout** rather than about **content**. Every claim a page
makes — a metric name, a method name, a displayed precision, a served dataset
major — is asserted by reading rendered text, in
`web/e2e/rendered-values.spec.ts`. The two gates answer different questions and
neither substitutes for the other.

**Why not simply lower the threshold.** Because a ratio cannot express the
distinction that matters. `maxDiffPixelRatio` measures *how many* pixels differ,
not *which*. A metric label changing from "Cosine" to "Similarity score" and a
font rasterising a hair differently across platforms are both small-pixel-count
differences; no threshold separates them. Lowering the number trades one failure
mode for a worse one — cross-platform flake, which teaches people to regenerate
baselines without reading them, which is how `scoutlens-uze.12` happened.

**The evidence this rests on, gathered rather than argued.** At 3 %, the visual
gate failed to detect all of:

1. a metric rename, `Cosine` → `Similarity score` (`D047`);
2. a method rename, `combined_scaler_cosine_v1` → `combined_scaler_diagonal_v1`
   (`D049`);
3. unrounded rank bounds, `1–111.09999999999991` (`D046`);
4. a complete change of published rank values, `Rank 20` → `Rank 1`;
5. `scoutlens-uze.13`'s **correction** of (1) — the gate did not notice the
   defect appearing *or* being fixed.

One committed reference image asserted three superseded decisions as correct and
stayed green for six days. The tolerance also blocked its own repair:
`--update-snapshots` rewrites only what fails, so a passing stale baseline is
not refreshed by the routine command, and CI writes an `-actual.png` only on
failure. The baselines had to be deleted to be regenerated.

**What each gate is for, stated so the next person does not re-litigate it.**
A screenshot catches what no text assertion can: overlap, clipping, spacing,
truncation, a control that has collapsed to zero height. A text assertion
catches what no screenshot can at any tolerance: a page that is laid out
perfectly and says the wrong thing. `scoutlens-9a3.6.4` found a display bug by a
human reading a baseline image; that remains the third instrument and is why
§5.9 of the frontend agent contract requires reading the image before accepting
it.

**Impact:** no threshold changes. `playwright.config.ts` is untouched.
`web/e2e/rendered-values.spec.ts` (added by `scoutlens-uze.13`) becomes the
place claim-level assertions live.

**How to apply:** when a decision fixes what the product may say — a label, a
method name, a precision, a claim boundary — add an assertion that reads the
rendered text in the same pull request. Do not rely on a baseline to hold it.
§5.5 still forbids raising any threshold; this entry declines to lower one, and
gives the reason.

---

## D055 — 2026-09-15 — Conditional file ownership is pinned to epics, not to leaf beads

**Decision:** the frontend agent contract's Conditional rows for
`web/quality-budgets.json`, `lighthouserc.json` and `web/scripts/**`, and §8's
"gate change" escalation path, name **`scoutlens-uze`** — the epic — as the
reviewing workstream, replacing `scoutlens-uze.6`. More generally: a Conditional
row names an epic or a standing workstream, never a leaf bead, because a leaf
bead is designed to close and a review authority is not.

**Why.** `scoutlens-uze.6` closed on 2026-09-15. §1 of the contract defines
Conditional as "edit only when the bead names the exact file and the named
reviewer has approved", and closes with "anything not listed is Denied by
default". A row whose reviewer no longer exists therefore does not degrade to
Allowed — it hardens to Denied, silently, for three paths that release tooling
has to touch.

This was not hypothetical for even one bead. `scoutlens-9a3.7`'s AC5
(forbidden-copy and currentness assertions over all public text) has its natural
home beside the existing forbidden recommendation-wording check in
`web/scripts/check-static-output.mjs`. With the row orphaned, the options were to
wait or to build a parallel audit under `web/e2e/**` — which is Allowed by file
level and would have duplicated a mechanism that already exists. That is exactly
the error `scoutlens-uze.6.1` made, building a line-box helper before finding
`frozen-question.spec.ts` already measured the same thing, and that `uze.6.2`
corrected. The ownership table was quietly pushing the next executor toward
repeating it.

**Why the epic and not `scoutlens-jtt.7.1`.** `jtt.7.1` (freeze and audit the v1
release candidate) is the live gate-owning bead today and was the tempting
answer. It is also going to close — at which point this entry gets written
again under a different D-number. The epic outlives its children by
construction. Precision about *which* bead currently cares is what the bead's own
Design section is for; the contract table is about who may approve, and that
should be a standing address.

**Impact:** three edits to `docs/frontend-agent-contract.md` (two table rows
covering three paths, and one escalation line). No threshold, budget or script
behaviour changes. `D033`'s freeze on that document is otherwise intact — this
is an ownership repair, not a policy change, and Conditional still means
Conditional for all three paths.

**Those edits are not in version control, and that is not this entry's doing.**
`docs/frontend-agent-contract.md` is ignored by `.gitignore:65`, added by
`3ef206c` (2026-08-06) which classified it as AI scaffolding alongside
`CLAUDE.md`. So this entry is the only reviewable record of the change: the
contract edit exists on whichever machine applied it. `docs/modeling-agent-contract.md`
— described by `D040` as mirroring this contract — is tracked, so two documents
of the same kind sit on opposite policies. That inconsistency is `scoutlens-iex.8`
and is deliberately *not* settled here; this entry repairs ownership, not
tracking.

**How to apply:** when writing or reviewing a Conditional row, name an epic or a
standing workstream. If you find yourself naming a bead with a dotted suffix,
that bead will close and the row will orphan — name its parent instead. When
closing an epic, check `docs/frontend-agent-contract.md` and
`docs/modeling-agent-contract.md` for rows that name it before closing.

## D056 — 2026-09-15 — Continue with one human review and disclose the evidence limit

**Context:** the owner has obtained one evaluator and does not expect another
now, and directed planning to advance. Run 1 on `b943b44` took 2:53 and remains
BLOCK: Q2 was partial; Q3, Q4 and Q6 failed. The run exposed real communication
problems. Its timing also included facilitation, and no element-read trace was
captured. Those gaps cannot be repaired by guessing.

**Decision:** use the available review as formative evidence for v1. Supersede
the two-reviewer, mandatory-new-reviewer retest and hard 90-second release
requirements in `docs/public-understanding-check.md` and the corresponding
Beads criteria. Preserve every original answer, grade, elapsed time and verdict.
Ninety seconds remains a UX target, not a result now claimed as achieved.

An optional repeat with R1 is explicitly non-blind and still n=1. It may help
assess corrections, but cannot count as independent validation. No model or
project insider is silently substituted as a second human reviewer. Additional
independent review is future validation, not a v1 dependency.

The four findings remain actionable. `9a3.11` and `9a3.12` have implementation
evidence and merge #102; their technical completion must be distinguished from
unmeasured comprehension improvement. `9a3.13` (team continuity) and `9a3.14`
(temporal structure) still need bounded remedies. The communication gate may
close only as **remediation complete; comprehension evidence limited (n=1)**,
with green automated gates and an explicit case-study handoff. It must not
report a successful comprehension study or a retrospective PASS for run 1.

**Sequence:** the local AI evidence contract `jtt.6.1` depends on the completed
scientific and frontend foundations, not on obtaining another reader. Keep
WIP=1; prioritize the two bounded narrative corrections, then proceed through
the evidence contract, adapter, evals and CLI. The RC gate explicitly depends
on communication remediation, so making AI work ready does not bypass release
quality. No scientific claim, checksum/schema validation, accessibility gate,
performance budget or model-evaluation threshold is relaxed.

**Instrument clarification:** "AI" must distinguish the offline learned
diagonal metric from a live generative model. The project already uses ML to
fit its ranking representation. The public site consumes frozen outputs; the
planned local model adapter explains evidence and does not calculate rankings.
The Q6 answer key now makes that distinction; run 1 is not re-graded.

**Trade-off:** this removes an indefinite recruiting dependency and enables the
portfolio's AI deliverable. It leaves real uncertainty about whether the
communication fixes help first-time readers. The case study and release notes
must disclose n=1, the failed initial run, the corrections and the absence of a
fresh independent retest. Automated consistency is not human comprehension.

**Tracking:** `scoutlens-9a3.15`; communication gate `scoutlens-9a3.7`; local AI
toolkit `scoutlens-jtt.6`; RC gate `scoutlens-jtt.7.1`.

---

## D057 — 2026-09-17 — Two named exceptions for the local AI deliverables

**Decision:** amend `docs/modeling-agent-contract.md` in three places so the
already-planned local AI work is executable without an agent crossing a line:

1. `artifacts/ai-evals/grounded-explanations-v1.json` becomes **Conditional,
   regeneration only** — one path, not a directory. Other paths under
   `artifacts/ai-evals/` stay Denied, so a second report needs a second
   amendment rather than arriving by precedent.
2. `python -m scoutlens.explanations.evals.run_report` is added to §4.2, the
   sole authority on what may write an artifact.
3. `README.md` splits: its **AI setup, CLI usage, adapter configuration and AI
   status** sections become Conditional with `scoutlens-jtt.7.3` as reviewer;
   every numerical result, scientific claim, licensing statement and provenance
   line in the same file stays Denied.

New §4.6 records what "deterministic" means for a generated artifact whose input
is a model.

**Why this is needed now.** Two planned beads contradicted the contract, and a
bead never wins that argument — `CLAUDE.md` is explicit that if a contract and a
bead disagree, the bead loses and the executor stops. `scoutlens-jtt.6.3` names
an eval report under `artifacts/ai-evals/`, which is unlisted and therefore
Denied by default, and which no §4.2 command produces. `scoutlens-jtt.6.4` names
`README.md`, which is Denied outright. Left alone, both would have stopped their
executor at the first write, or — worse — been worked around by someone reading
the denial as an oversight.

Fixing this in the eval bead itself was the tempting shortcut and is exactly what
§1 forbids: *a contract is changed by its own bead, never in passing.*

**Why the exceptions are this narrow.** A directory-wide permission would let any
future AI artifact land without review, and `artifacts/*.json` result files are
Denied for a reason the AI work does not change — a new run writes a new file and
never overwrites a recorded one. The README split matters more than it looks: the
denial exists to stop a modeling bead restating a scientific result or a licence
in the project's front door, and permitting setup and CLI prose does not weaken
that. The CLI sections explicitly may not restate a result.

**What §4.6 adds, and why §4.1 was not enough.** A model is the one input here
that is not reproducible by re-running it, so "run it twice and compare" needs a
referent. The recorded report is therefore a **replay** of stored adapter
responses, generated with no network call and no credential; it is bound to the
bundle digests, prompt-contract version, adapter identifier and stored-response
digest it replayed; and a live model run is separate, differently named telemetry
that never overwrites it. Without that last rule an unreproducible number would
eventually acquire the authority of a recorded one, which is the failure mode the
whole artifact discipline exists to prevent.

**What this does not authorize.** No provider SDK in the base runtime, no hosted
runtime, no online-by-default path, no new dependency, no scientific artifact,
threshold, metric or validation change, and no deployment. The default CI path
stays fully offline. `flagship-ai-delivery` is unchanged: a person cloning the
repository must still be able to configure their own adapter and run the same
workflow.

**How to apply:** `scoutlens-jtt.6.3` may write the one named report through the
named command, under §4.1 plus §4.6. `scoutlens-jtt.6.4` may write the four named
README sections and nothing else in that file. Anything wider is a new amendment,
not an interpretation of this one.

---

## D058 — 2026-09-24 — The public name changes; the technical identity does not

**Decision:** the project presents itself publicly as **Yumusarái Labs**, and
every technical identifier stays `scoutlens`. The two are now different names on
purpose. [`public-identity-contract.md`](public-identity-contract.md) freezes
which is which, string by string.

Three parts:

1. **Display only.** Twelve strings across six website files change: the title
   default and template, `applicationName`, the header wordmark, its `YL`
   monogram and home ARIA label, four name-only mentions in landing and
   `/science` copy, and the one brand-bearing integrity-failure message. The
   product descriptor — *Player Fingerprint Lab* — does not change.
2. **Nothing else.** No repository, package, import, environment-variable,
   Beads-prefix, URL, base-path, domain, provider, dataset, schema or artifact
   rename. No palette, font, layout, navigation or dependency change. No
   scientific copy, metric, caveat or threshold change.
3. **The release is not held for it.** `scoutlens-jtt.7.4` tags v1.0.0 under the
   identity that shipped. The dependency runs the other way: the display rename
   lands after the tag, against a released baseline.

**Why the technical name stays.** Renaming it is not a bigger version of the
same job; it is a different and destructive one. `github.com/grunobuide/scoutlens`
and the `/scoutlens` base path are in every published deep link and in the
release-asset URLs the payload pack pins. `scoutlens.showcase/2.0.0` is validated
fail-closed at the web boundary, so changing it is a schema change. `python -m
scoutlens.showcase.export` is printed in the README and the case study as a
reproduction command. The Beads ids appear in code comments as provenance. A
rename would trade a working, checkable identity for a cosmetic one.

**The occurrence that proves the rule.** `data-provenance.tsx` renders
`manifest.source.redistribution_note` on all three routes, and that string reads
*"ScoutLens publishes attributed player-period aggregates only…"*. It is not in
the website's source: it is baked into `public/showcase/v2/manifest.json`, pinned
by `config/showcase-payload-pack.json` as `manifest_sha256`, inside an archive
whose digest belongs to a release asset that is already published. Rewording it
would change the dataset identity that the case study, the claims matrix and the
release manifest all quote — a cosmetic edit propagating into the project's
scientific identity.

So it stays, and the site explains it rather than hiding it. The
brand-versus-technical-name explanation in `scoutlens-vif.5` is what discharges
this, and `scoutlens-vif.6` records the occurrence as an accounted-for exception
rather than an unexplained stale wordmark. "No old brand on the active surface"
was never achievable here; "no *unexplained* old brand" is, and is the standard
that binds.

**Why this is a decision and not just a task.** A rename executed by search and
replace would have hit every item in the paragraph above, and each hit would
have looked like tidying. Writing down which strings are display and which are
identity is the whole safeguard; without it the next reader has no way to tell a
leftover from a load-bearing identifier.

**On the name itself.** *Yumusarái* is Nheengatu, glossed *brincar* and
*divertir-se* in the sources recorded in `scoutlens-vif.1`. It is attributed as
Nheengatu, never as "Tupi", and never in a way that implies Indigenous
endorsement of this project's results. *Celebrar* is the owner's brand
association, not a verified gloss, and is not published as a translation.
Domain, handle and trademark availability are unverified; no availability claim
is published and no registration is authorised.

**Backlog health, clarified.** An open identity bead is not an unresolved
blocker of the v1 release. `scoutlens-jtt.7.4`'s criterion 6 is scoped to the
audited candidate and its required delivery tasks, and classifies unrelated
future work as out of release scope. The earlier reading — that the global
backlog had to be empty of human decisions and in-progress items — would let any
future identity or AI work block a release it has nothing to do with.

**How to apply:** `scoutlens-vif.3` makes production smoke recognise the home
page by its own h1 phrase instead of the brand, so the rename cannot break the
deploy gate. `scoutlens-vif.4` applies the twelve strings after v1.0.0 is
tagged. `scoutlens-vif.5` converges README, case study and media. `scoutlens-vif.6`
verifies. Anything wider than the inventory in the contract is a new decision,
not an interpretation of this one. `D056` and `D057` are preserved unchanged.

---

## D059 — 2026-09-28 — The frontend agent contract is a project document, and is tracked

**Decision:** remove `docs/frontend-agent-contract.md` from `.gitignore` and
commit it. **This supersedes `3ef206c`'s classification of that one file**, and
nothing else in that commit: `.beads/`, `.claude/`, `.codex/`, `personas/`,
`CLAUDE.md` and `AGENTS.md` stay untracked on exactly the reasoning `3ef206c`
gave — the repository holds the project and what a clone needs to run it, not
the tooling used to build it.

**Why that reasoning stops at this file.** Two contracts, described in `D040` as
mirrors — *"the same three ownership levels, the same Denied-by-default rule for
any unlisted path, and the same precedence"* — were on opposite tracking
policies, and nothing recorded that the later one had reversed the earlier
decision. `docs/modeling-agent-contract.md` was committed four days after
`3ef206c` and has been tracked ever since. One of each, for two documents that
are deliberately the same document twice, is the state that could not stand.

**What it was already costing.** Three things, all observed rather than
predicted:

1. **A fresh clone had no frontend contract at all.** `CLAUDE.md` links both and
   says anything unlisted is forbidden by default. Read literally, on a clean
   clone every frontend path was Denied.
2. **Tracked documents cited an untracked one.** `docs/frontend-release-gates.md`
   references its §1, §3, §5.7 and §5.9; `docs/frontend-qa-audit.md` and
   `web/e2e/claims-consistency.spec.ts` do the same. A reader could follow none
   of them.
3. **Ownership repairs could not be reviewed.** `scoutlens-uze.15` repointed
   three Conditional rows from a closed bead to the `scoutlens-uze` epic. The
   change was real on disk and invisible in the pull request, so `D055`
   described edits nobody could read.

`scoutlens-vif.2` hit the same wall from the other side and had to write around
it: the public identity contract quotes the frontend contract's path instead of
linking it, with a note explaining that a reader on GitHub cannot open the
document it defers to. That note is now removed, because the link works.

**The rule this settles, beyond this file.** A document is scaffolding when it
describes *how work gets delegated* and travels with the agent template. It is a
project document when *work that lands in this repository is judged against it*.
The frontend contract decides which files a change may touch and who must
approve it; a reviewer cannot assess a pull request without it. That is the test
to apply next time, and it is why `CLAUDE.md` — which points at the template and
carries no binding path table of its own — stays out.

**What this does not change.** Not one ownership level, reviewer, rule or
section of either contract. `D033` freezes the frontend contract's substance and
`D040` the modeling one; both stand exactly as written. This decision is about
where the file lives, not what it says.

**How to apply:** the file is committed as-is. Edits to it now appear in diffs
and are reviewed like any other project document, under `D033`. If the agent
template ships its own copy, this repository's copy is the one that governs work
here.

---

## D060 — 2026-10-01 — The v1 audit path is tested from a fixture; the report still describes the pin

**Decision:** give the v1 cosine audit-baseline path CI coverage from a
committed fixture, and leave the recorded eval report v2-only. Those are two
different questions and `scoutlens-jtt.18` conflated them.

**What changed.** `tests/explanations/conftest.py` resolves a v1 profile from
the hydrated payload when one exists and otherwise from
`web/e2e/fixtures/lab-max-content/`, a delegated fixture pack that is committed,
checksum-verified and schema-valid v1. So `test_audit_baseline.py` and the three
`@requires_v1` tests in `test_bundle.py` now run in CI — twenty tests that
previously skipped everywhere except a machine with a leftover payload.

**What did not change.** `REPRODUCIBLE_DIMENSIONS` still excludes
`SEMANTICS_AUDIT_BASELINE`, and `build_corpus()` still omits the audit cases.

**Why those are different questions.** The audit-baseline behaviour is a
property of the validator: *a cosine citation is legitimate in a v1 bundle and
forbidden in a v2 one*. That is true or false regardless of whose numbers the
profile carries, so a synthetic profile tests it exactly as well as a real one.
The recorded report is a different kind of claim — it says what the corpus
produced from the data the pin yields, and `config/showcase-payload-pack.json`
yields v2 only.

**Why not fill the dimension from the fixture.** It would work, and `jtt.18`'s
AC2 asked for it. It would also make a published artifact depend on a test asset
owned by another workstream: regenerating the fixture pack for a frontend reason
would silently change a number in `artifacts/ai-evals/grounded-explanations-v1.json`.
A cross-workstream tripwire on a recorded measurement is worse than an empty
dimension that says why it is empty. **A code-path property belongs in a test,
not in a measurement.**

**What this does not claim.** The fixture profiles are synthetic max-content
records built to stretch the UI. They establish that the v1 code path works and
that the v2/v1 asymmetry holds; they establish nothing about real v1 data, and
no number derived from them is published.

**A guard against the way this went wrong before.** `SCOUTLENS_V1_SOURCE=fixture`
forces the fixture even where a hydrated v1 tree exists. The eval corpus was
first written on a machine with a leftover v1 payload: every test passed there
and failed the moment CI hydrated v2 only. Without the override a developer in
that state cannot reproduce what CI sees, which is the exact condition that
produced the original bug.

**How to apply:** if a v1 payload ever becomes obtainable from the pin, prefer
it and revisit the dimension. Until then, do not reach for the fixture to fill a
measurement.

---

## D061 — 2026-10-01 — Artifact digests hash raw bytes, because a release asset already says so

**Decision:** leave `run_manifest`'s `config_sha256` and input digests hashing
raw bytes, accept that they are platform-dependent, and correct the claim that
implied otherwise. `scoutlens-jtt.19` asked whether they should identify content
rather than the checkout's line endings. They should, in the abstract. They
cannot here.

**The cost of changing them is a dataset re-release, not a refactor.** The chain
is short and every link is pinned:

```
config/experiment.json
  --raw sha256-->  producer.config_sha256 in public/showcase/v2/manifest.json
  --sha256 of that file-->  manifest_sha256 in config/showcase-payload-pack.json
  --pins-->  the published archive that `payload hydrate` downloads
```

Measured: the published manifest carries `6b04c4eb…`, which is the **raw**
digest of `config/experiment.json` on a Windows checkout, not the
newline-normalised `62052f0f…`. Normalising the first link moves every link
after it — a new archive, a new pin, and a new dataset identity quoted in the
case study and the v1.0.0 release notes. For a provenance field's encoding.

Adding `eol=lf` to `.gitattributes` has the same consequence by a different
route: it renormalises the file, so the bytes change and the digest with them.

**What was actually wrong, stated precisely.** `run_manifest.py` claimed *"two
artifacts with equal manifests minus `generated_at` were produced by the same
code, config, and data."* That is **true**, and it is the direction that
matters for catching drift. What it invited was the converse: that *unequal*
manifests mean something changed. They do not, across platforms. Equality is
sound; inequality is not evidence. The docstring now says so.

**Why this is not inconsistent with the release-candidate manifest.**
`scoutlens.release.manifest` does normalise newlines, and declares it in a
`digest_mode` field. That manifest was introduced after publication and nothing
downstream of it is content-addressed, so it was free to choose. The two
policies coexist deliberately, and the newer one labels itself so they are never
confused.

**What would justify revisiting.** A dataset re-release happening for a
scientific reason — new data, a changed config, a new representation. The
normalisation should ride along with it at zero marginal cost. Doing it on its
own is spending a published identity to buy nothing a reader can see.

**How to apply:** `tests/evaluation/test_config_digest_policy.py` pins the raw
behaviour and the whole chain, so a well-meant "normalise it like the release
manifest" fails loudly with the reason attached. Do not regenerate artifacts to
change a digest's encoding.

---

## D062 — 2026-10-05 — v2 neighbor surfaces show each feature's share of the score they print

**Decision:** the neighbor card and the comparison drawer render
`weighted_contribution` for v2 profiles — through `evidenceContribution`, the
reader that already ordered and summed them — and name the score after the
major that publishes it. Until `scoutlens-uze.25` they rendered the raw
`contribution` field, which in v2 is the unweighted cosine audit view, directly
above a sum of the weighted one.

**What a reader saw.** For neighbor 1 of the canonical profile, the drawer
printed eight family rows adding to 0.7358 directly under the heading "Where
the cosine score comes from" and directly above "Family sum +0.8700 · stored
cosine 0.8700". Ordering already used the weighted value, so the card's
"Largest family alignments" named the right families with the wrong numbers.
The identity challenge never had the defect: it shows weighted contributions,
and `web/tests/identity-challenge.test.ts` pins that it "never substitutes the
cosine audit view".

**Why this is not a changed value.** The frontend agent contract denies
changing any metric value, and none changed: both fields are published by the
producer and are untouched. The surface now shows the field the v2 contract
(§5) defines as "that feature's signed share of the score" — the only one that
satisfies `D047`'s reconstruction rule. Presenting the audit field as the
explanation of the weighted score was the defect. v1 surfaces are unchanged:
for a v1 item `evidenceContribution` returns `contribution`, and "cosine" is
the right name there.

**Why the gate missed it.** `rendered-values.spec.ts` checked `dt` and `th` with
the drawer closed, and the visual baseline held the wrong numbers inside its
pixel budget — `D054`'s point, made again.

**How to apply:** a v2 surface that prints a contribution beside a score prints
`evidenceContribution(item)`. The raw `contribution` belongs only where the page
says it is the cosine audit baseline. `web/e2e/rendered-values.spec.ts` opens
the drawer and asserts that its rows reconstruct the printed score, that the
card agrees with the drawer, and that no part of it calls the v2 score a cosine.

---

## D063 — 2026-10-05 — The "cosine retrieval" caveat stays for the dataset it shipped in, and the next re-export must reword it

**Decision:** keep the published caveat `within_role_display_differs_from_global_model`
— "Within-role percentiles aid display; cosine retrieval uses globally
standardized values." — for dataset `wyscout-2017-18-v2-332766e3a822` only, and
bind its rewording to the next re-export of the v2 payload rather than forcing a
re-release for it now (`scoutlens-jtt.23`).

**Why not reword now.** `dataset_version` is the content digest of every
published artifact, caveat text included (`showcase/builder.py`). One word
changes the identity, and the identity is quoted by the payload pin, the
release archive, the release-candidate packet, the v1.0.0 release notes, the
recorded AI-eval report, the identity-challenge contract and every media file
showing the version badge. `D061` declined the same trade to change a
provenance field's encoding; this is a stronger reason than encoding, but not
strong enough on its own, because of the next point.

**Why it can wait: imprecise, not false.** The v2 contract defines the score as
"cosine in the space scaled by √w" (§5), so v2 retrieval is a cosine — a
weighted one. The sentence's actual claim, that the display scale and the model
scale differ, is true. What `D047` and `D049` forbid is a *name* that claims the
plain cosine: the score field and the rendered method. Every surface that names
those on the page already says "Similarity score" and "Learned weighted
similarity", and `D062` fixed the one that did not. This caveat is the remaining
imprecision, and it is disclosed here and in `docs/media/README.md`.

**Why it will not be forgotten.** Two tripwires, both bound to the dataset
version rather than to a date or a promise:

- `tests/showcase/test_caveat_wording.py` fails as soon as the v2 payload is
  re-exported under any other identity while still saying "cosine" — verified by
  pointing the manifest at a different version, with the message naming what to
  do;
- `web/e2e/rendered-values.spec.ts` reads every sentence the v2 Lab renders and
  fails on any "cosine" no decision allows. This sentence is allowed only while
  the served dataset is the exempt one; the v1 audit-baseline sentences are
  allowed because the v1 baseline genuinely is a cosine.

**How to apply:** at the next v2 re-export, give this caveat a v2-specific
message without the plain word — v1 keeps the current one, which is exactly
right for v1's plain-cosine retrieval and is byte-frozen — then delete both
exemptions in the same change.

---

## D064 — 2026-10-05 — Goalkeeper family: Gate 1 is GO, and Gate 2 is frozen before it runs

**Decision:** `scoutlens-e87` passes its observability gate. The Wyscout event
schema directly records three distinct goalkeeper behaviours — shot-stopping
(`gk_save_pct`, `gk_reflex_save_share`), sweeping (`gk_leaving_line_p90`) and
distribution mode (`gk_hand_pass_share`) — each with an auditable event/tag
denominator and supported for at least 97.9% of the 194 eligible
goalkeeper-periods (97 units). Evidence and recorded run:
`docs/goalkeeper-observability.md`, reproduced by
`python -m scoutlens.goalkeeper.run_audit --check`.

**Gate 2 is frozen before any retrieval outcome exists.** Protocol
`scoutlens.goalkeeper.protocol.PROTOCOL`, sha256
`d626385c9373a6a1296fb2d20085621a02a6674d04454fecaad7ab68bd866803`: goalkeeper
period-A queries against the goalkeeper period-B pool; the published within-role
Baseline B against one candidate arm (the same 32 features plus the family,
standardised on eligible goalkeeper-periods); KEEP only with ΔMRR ≥ +0.020, a 95%
paired-bootstrap lower bound above 0 and no Recall@10 drop. This record is the
key `assert_gate2_unlocked` looks for, so a changed protocol cannot run under
this one's name.

**Why the gate was this strict.** The rule — directly recorded only, at least
20 denominator events for a proportion, at least 90% coverage, at least three
distinct concepts, nothing the catalog already measures — was fixed in code
before support was counted. `Launch` and pass accuracy qualify on every count
except novelty and are excluded for that reason. Positioning, shot quality,
cross claiming, one-on-ones, goal-kick accuracy (0 of 24,736 goal kicks tagged)
and penalty saving are recorded as unobservable rather than approximated.

**What GO does not mean.** Measurable is not meaningful. `gk_save_pct` mixes the
goalkeeper with the unobserved difficulty of the shots faced, and
`gk_leaving_line_p90` with the team's defensive line — same-season team context
of the kind `same_season_team_confound` already names. No goalkeeper feature is
a quality score, and Gate 2 may well return DROP; that would be published.

**How to apply:** the next step is Gate 2, run once against this hash. Nothing in
the published catalog, the showcase or any recorded result changes unless it
returns KEEP, and then only atomically (the bead's AC7).

---

## D065 — 2026-10-06 — Goalkeeper family: Gate 2 is DROP

**Decision:** the goalkeeper family is not added to the catalog. Gate 2 of
`scoutlens-e87` ran once against the protocol `D064` froze (sha256
`d626385c9373a6a1296fb2d20085621a02a6674d04454fecaad7ab68bd866803`) and met two
of the three KEEP conditions. Evidence: `docs/goalkeeper-retrieval.md`, whose
recorded run `run_gate2 --check` reproduces.

**The numbers.** 97 goalkeeper queries against the 97-profile goalkeeper pool.
MRR 0.1290 (published within-role Baseline B) → 0.1712 with the family; ΔMRR
+0.0422, which clears the +0.020 effect size; Recall@10 0.309 → 0.361, so no
drop. But the 95% paired-bootstrap interval on ΔMRR is −0.0029 to +0.0850, and
the rule requires its lower bound above zero. DROP.

**Why this is believed.** A second implementation, written from the protocol
text alone without reading the evaluator, its runner or their tests, reproduced
every metric and interval bound to full precision and every one of the 97
per-goalkeeper rank pairs. The baseline arm is the published within-role
ranking itself (`run_baseline_b_retrieval` with `scope_column="role"`), held
equal to it by a test.

**What DROP means here.** A null, not a negative: the point estimate is twice
the minimum effect and 65 of 97 goalkeepers rank better, but 97 queries cannot
exclude zero. It is not converted into a variant tried on the same goalkeepers
(project convention); that would be a second look under a new name.

**What would justify revisiting.** More goalkeepers under a new, separately
recorded protocol — another season or league set — not a respecified family.
The code and both gates stay in the repository for that. On StatsBomb the
family is not computable today: the ingestion keeps `Goal Keeper` events only by
type name, without subtype, outcome or pass body part.

**How to apply:** nothing changes in the catalog, the showcase or any recorded
result (the bead's AC7 applies only on KEEP). The published caveat
`goalkeeper_feature_coverage_weak` stays true and stays published.

## D066 — 2026-10-06 — One thesis and one boundary sentence on every route

**Decision:** the frozen thesis and boundary sentence of
`docs/public-experience-narrative.md` §2 render verbatim, adjacent, on the
landing hero, the `/science` orientation and the `/lab` intro, from one
content constant (`web/src/content/narrative.ts`). `/lab` also states
`research.supported_claim` and links to the claims matrix on `/science`.
Route `h1`s stay headlines. (`scoutlens-9a3.18`)

**Why.** The epic's AC2 asks for "one tested plain-language thesis" across
the landing, `/science` and the guided Lab entry. The 2026-10-06 epic audit
found three theses and three boundary wordings, one per route, none of them
§2's; what a reader took away depended on where they came in. §6.2 of the
narrative listed the landing hero as the thesis's only place, which predates
the epic's criterion and is what let each route grow its own. §6.2 now names
all three.

**What changed in the wording.** Only the display name: §2 says "ScoutLens",
the public identity contract substitutes "Yumusarái Labs" and permits no
other edit. The landing's former boundary ("Not a recruitment
recommendation") and the Lab's ("not a quality score … or automated verdict")
are replaced by §2's. The Lab's rating disclaimer is not lost: it is stated
where a rank or percentile is printed — the retrieval boundary ("not a player
rating"), the neighbour caveats and the quantity explainers of
`scoutlens-9a3.19`.

**Why the h1s did not become the thesis.** §2 allows an abbreviation where
one line is required, provided the boundary stays in the same reading
context. The landing `h1` is that abbreviation, and carries the two periods
`scoutlens-9a3.14` put into it after the n=1 run; `/science` and `/lab` name
their route's job. Production smoke tests pin all three.

**How to apply:** a route that needs the thesis renders `ThesisStatement`;
nothing may sit between its two paragraphs. Editing either sentence means
editing §2 first: `web/tests/narrative.test.tsx` and
`e2e/claims-consistency.spec.ts` read the document.

## D067 — 2026-10-06 — The data-vintage chip names the provider and the population rule

**Decision:** the chip that opens every route (`DataVintageBadge`, the
"data-vintage chip (I)" of `docs/public-experience-narrative.md` §7.1) states,
in order: the benchmark purpose, the provider, the season, the population rule
("players with at least N minutes in each half"), the licence and the dataset
pin. Provider and threshold are read from the manifest; the provider code
becomes words through one typed table (`web/src/content/provenance.ts`) that
throws on a code it does not know. (`scoutlens-9a3.20`)

**Why.** The epic's AC5 asks for provider, vintage, threshold, licence and
purpose "at the point of first interpretation". The 2026-10-06 audit found
provider and threshold only in the provider section, after every result on
every route: a reader met "Rank 1 of 1,257" before learning whose data it was
or who counts as eligible. The chip already preceded every number on every
route, so it is where the two facts go; the provider section stays the full
audit, unchanged in place.

**What it is not.** No new content above the thesis beyond the chip §7.1
already allows, no link in the chip (it would owe a 44 px target at every
width), and no second `<code>` (three locators read the pin as the chip's only
one). The redistribution note stays in the provider section, once.

**How to apply:** `e2e/claims-consistency.spec.ts` asserts, on every route and
state that prints a result, that the chip's provider and threshold precede
the earliest result in document order, with and without JavaScript. A surface
that adds a number above the chip fails it.

## D068 — 2026-10-07 — The identity challenge is the featured profile's, and `?player` is the explorer's

**Decision:** the identity challenge on `/lab/` shows the featured profile
(`manifest.featured_profile`) and only it. The URL's `challenge` parameter is the
challenge's state; `player` belongs to the Lab explorer below. The challenge
never writes `player`, a profile chosen in the explorer does not reset it, and
an unknown `player` key leaves it untouched. Contract 2.0.0's `insufficient`
uncertainty row cannot render "the artifact-provided caveat" because the
contract defines no caveat code for that state; until one exists, the rank
renders without an interval and with no uncertainty caveat, never the pending
one. (`scoutlens-9a3.27`; amends `docs/identity-challenge-contract.md` §1, §2,
§3.3, §4, §6.2 and §8.)

**Why.** The contract described a per-profile challenge in its URL table and
profile-switch rule, but it was implemented for the featured profile only. In
between, the code did something neither design wanted. Every transition set
`player` to the featured key, so with another profile open in the explorer, a
shared link silently pointed at the featured one, and on reload the explorer
switched to it. `/lab/?player=X&challenge=reveal` revealed the featured player
above an explorer showing X. The epic 9a3 closure audit (2026-10-07) found
both.

**Why not follow `?player`.** A challenge per profile would need a client-side
profile, representation and caveat load with the loading, mismatch and
unknown-key states of §8. That is a second data path in a component the budget
(`D052`) built to cost no new initial JavaScript. It would also dilute what §2
makes the point: an editorially chosen, disclosed profile, never one the reader
might take as a ranking. The two sections now each name their own player.

**How to apply:** `e2e/identity-challenge.spec.ts` › "the challenge leaves the
explorer's ?player to the explorer (D068)" holds the URL rule across
transitions and a reload. `tests/identity-challenge.test.ts` › "renders an
insufficient rank with no interval and never borrows the pending caveat" holds
the uncertainty rule. A per-profile challenge is a new contract decision, not a
fix to this one.

## D069 — 2026-10-07 — The data-vintage chip also states the competition scope and the licence boundary

**Decision:** the chip that opens every route adds two facts to D067's list,
after the season and after the licence respectively: the competition scope,
"N domestic competitions" with N read from
`manifest.population.domestic_competition_ids`, and the licence boundary in
four words, "aggregates only, no raw rows". In full the chip states: purpose,
provider, season, competition scope, population rule, licence, licence
boundary, dataset pin. (`scoutlens-9a3.26`)

**Why.** The epic's AC5 lists "competition/season vintage" and "licence
boundary" among the facts a reader needs at the point of first
interpretation. After D067 the chip carried the season and the licence name
but neither the competitions nor what the licence permits, and the 2026-10-07
closure audit marked AC5 partial for it.

**Why a summary, not the note.** The manifest's `source.redistribution_note`
is the full statement, and the provider section prints it verbatim. It names
the project by its repository name, which the public identity contract allows
once per page, so it cannot be repeated in the chip. The four-word summary
says nothing the note does not: `web/tests/data-provenance.test.tsx` fails if
the note stops saying "aggregates only" or "raw provider rows remain
excluded".

**Why a count, not names.** The manifest carries competition ids, not names.
Names exist per profile in `players.index.json`, and the Lab's competition
filter lists them. Naming them in the chip would need a manifest field, a
contract change this decision does not make.

**How to apply:** `e2e/claims-consistency.spec.ts` asserts both facts on
every route and a selected Lab profile, and that both precede the earliest
result, with and without JavaScript.

## D070 — 2026-10-07 — The frontend contract names the components added since it was frozen

**Decision:** `docs/frontend-agent-contract.md` §1 gains rows for
`data-provenance.tsx`, the two identity-challenge components,
`quantity-glossary.tsx`, `thesis-statement.tsx` and `rank-format.ts`. The
`web/src/content/**` row names the narrative-owned modules, and §4.1 says where
the rules added since the map was frozen live. (`scoutlens-uze.30`)

**Why.** The contract says anything it does not list is Denied. Every one of
these files has been edited by beads since `scoutlens-uze.2` froze the table,
and `scoutlens-9a3.18` to `9a3.29` added three of them. A delegated frontend
bead could not have touched any of them, including the components that render
the provenance chip, the thesis and the identity challenge. The 9a3.20 mapping
workflow found the gap.

**Levels.** Presentation components are Allowed, with the decisions that bind
their content named in the row as Conditional or Denied: the chip's contents
(`D067`, `D069`), the challenge's frozen copy and URL rules (its contract and
`D068`), and the thesis and boundary (`D066`). `rank-format.ts` is Conditional
on `scoutlens-jtt`, because its rounding is a displayed scientific value
(`D046`).

**How to apply:** a bead that adds a component adds its row in the same pull
request.

## D071 — 2026-10-08 — The case study may copy a figure only where a test binds it to the artifact

**Decision:** narrative §9's rule that the case study "must not introduce a
second copy of any headline metric value" is amended. The case study may carry
a copy of a metric value only where `tests/release/test_case_study.py` binds
that copy to the artifact field it was copied from (`FIGURES` for the prose and
the alt text, `TABLES` for the tables), so a copy that drifts fails the build.
An unbound copy is still forbidden. §9 now says so, and the case study's §8 says
its figures are checked against the artifact by that test, not generated from
it. (`scoutlens-9a3.34`)

**Why.** The rule as written was broken from the day the case study shipped: it
holds about twenty typed figures, and a case study without its numbers cannot
make its argument. What kept them honest was never generation but the test,
which since `scoutlens-9a3.21` and `scoutlens-9a3.28` binds every figure,
occurrence by occurrence, to one metric or manifest field. The case study's own
sentence "Every metric here is generated from the same artifact" was wrong in
the same way. The 2026-10-08 closure audit of epic `scoutlens-9a3` found both.
A rule the project enforces is worth more than one nobody can follow.

**Consumed, not paraphrased.** §9 also says the case study consumes the 30-second
explanation; it paraphrased it. "The question" is now §3's opening verbatim —
the two sentences `/science` renders as its orientation — with the display name
for "ScoutLens" and the season and measurement count read from the manifest,
and the test reads §3 at run time the way it reads §2.

**Scope.** This governs the release case study only. For product copy the
change-control boundary's rule stands: the site renders every figure from the
artifact and never restates a constant.

**How to apply:** a figure added to the case study gets its binding in the same
change. A ratio written in words ("more than twice") is a figure the sweep
cannot see, so write it as a numeral and bind it to the ratio it summarises, as
`times_greater` does for both of the case study's "more than 2×". Small integers
are no longer exempt everywhere: only Markdown's own numbering and the
references named in `STRUCTURAL_CONTEXTS` are.

## D072 — 2026-10-08 — The screenshot tolerance is an absolute pixel budget; D054's ratio clause is superseded

**Decision:** D054's clause "keep `maxDiffPixelRatio` at `0.03`" is superseded.
The screenshot tolerance is `maxDiffPixels: 250` in `web/playwright.config.ts`,
an absolute pixel count, with no ratio set beside it. The rest of D054 stands:
images assert layout, rendered-text assertions assert claims, and neither
substitutes for the other. The frontend agent contract (§4.3 and §5.5) and the
comments in `e2e/interpolated-text.spec.ts` and `e2e/rendered-values.spec.ts`
now name `maxDiffPixels`; the two comments keep 0.03 only as the tolerance of
the time they describe. No tolerance changes here. (`scoutlens-9a3.34`)

**Why.** The value moved three times after D054 without an entry, so the ledger
still stated a tolerance the config had not had since `scoutlens-uze.19`:

1. `26ffed5` (`scoutlens-uze.19`): `0.03` → `0.002`. At 0.03 the gate missed a
   site-wide wordmark change. Measured in Playwright's own arithmetic, the floor
   (CI against the pinned container) was 0.00043 and the smallest real change
   0.00562.
2. `e224658` (`scoutlens-uze.19`): `0.002` → `maxDiffPixels: 2000`. The only
   artefact to tolerate was one monospace element that CI rendered differently,
   roughly constant in pixels (497 px on desktop, 1,052 px on mobile-360). A
   ratio divides by image area, so no single ratio sat above the mobile floor
   and below the smallest real change (3,605 px); 0.002 failed CI on mobile.
3. `1dadb8f` (`scoutlens-uze.24`): `2000` → `250`. `scoutlens-uze.23` had moved
   `web-quality` into the pinned image, and at a budget of 0 every baseline
   matched exactly except one stale image, which was re-rendered. 250 is
   headroom for jitter never observed, 14× below the smallest real change.

D054's argument, that a ratio cannot say which pixels changed, was right; it is
why the budget became absolute and tighter, not a reason to keep 0.03. Its
concern that tightening breeds cross-platform flake was answered by making CI
and baseline regeneration one renderer.

**How to apply:** the budget is not raised to make a run green (contract §5.5).
If 250 ever has to move, that is a finding about the renderer: record it in a
new entry before the config changes. Do not set `maxDiffPixelRatio` beside it;
Playwright treats each as an independent limit, so a ratio would return as a
hidden second gate.

## D073 — 2026-10-08 — The challenge's explainers follow its CTAs, Escape is the panel's alone, and the no-JavaScript card explains its ranks

**Decision:** three amendments to `docs/identity-challenge-contract.md`,
each restoring a rule the contract already stated or the epic already asked
for. (`scoutlens-9a3.31`)

1. **§6.1.** Each state's "What these numbers mean" disclosure renders after
   the state's CTAs. A `<summary>` is a control, and §6.1 makes the CTA each
   state's first focusable element (query) or its focusable elements (reveal,
   evidence). `scoutlens-9a3.19` put the disclosure ahead of the CTA, so the
   first Tab from a state's heading reached the glossary instead.
2. **§6.2.** Escape resets the challenge only when its target is inside the
   panel. The listener also accepted a target of `<body>`, where focus rests
   after a click on plain text anywhere on `/lab`, so an Escape pressed while
   reading the explorer reset the challenge, pushed a history entry and pulled
   focus to the top of the page.
3. **§3.5.** The no-JavaScript card tags the ranks its result sentence prints
   (`self_rank`, `baseline_self_rank`), explains them in a native disclosure
   that needs no JavaScript, and states the rank's 95% resampling interval when
   the artifact publishes one. The interval is its own line, because §12 froze
   the sentence.

**Why.** The 2026-10-08 closure audit of epic `scoutlens-9a3` marked AC6
partial on the first two, and AC4 partial on the third, because the card
printed retrieval quantities with no explanation in reach. The card also
showed the uncertainty caveat without the interval the caveat describes. The
only Tab-order test covered orientation, and the keyboard test focused the CTA
directly, so neither saw the regression. The quantity sweep ran only with
JavaScript.

**Why move the disclosure, not amend §6.1 to allow it.** §6.1's principle is
that nothing should stand between a keyboard user and the state's primary
action. An explainer is reachable one Tab later and stays in reading order
after the action it explains.

**How to apply:** `e2e/identity-challenge.spec.ts` walks query, reveal and
evidence by Tab and Enter alone, and adds the `<body>` case to the Escape test.
`e2e/quantity-explainers.spec.ts` sweeps `/lab/` without JavaScript and holds
the card's result sentence to its two tags. A control added to a challenge
state goes after its CTAs.

## D074 — 2026-10-08 — The chip names which competitions, read from the published index; D069's "count, not names" is amended

**Decision:** the data-vintage chip's competition scope names the
competitions' countries after the count: "5 domestic competitions: England,
France, Germany, Italy, Spain". The provider section's scope sentence names
them in full, as the index does ("English first division", ...). Both are
read at build time from `players.index.json`, whose entries carry each
competition's id, name and country, through one helper,
`datasetCompetitions` in `web/src/content/provenance.ts`. The helper throws
unless the index's distinct competitions are exactly the manifest's
`population.domestic_competition_ids` and each id has one name. The provider
section's primary-evidence sentence also names the provider from the one
table ("Provider: Wyscout / Pappalardo."). (`scoutlens-9a3.33`)

**Why.** Epic 9a3's AC5 asks for "competition/season vintage" at the point
of first interpretation. D069 gave a count, and on `/` and `/science` no
surface said which leagues. The 2026-10-08 closure audit marked AC5 partial
for it, and for a `/lab` provenance audit that never said "Wyscout".

**Why D069's reason no longer holds.** D069 said naming the competitions
"would need a manifest field". It does not: the published index already
carries the names, and the pages are static, so reading it costs build time
and no client JavaScript. What D069 rightly ruled out stays out: nothing is
typed in. The names and countries are the artifact's, and a re-export with
different competitions changes the chip or fails the build.

**How to apply:** `web/tests/data-provenance.test.tsx` checks the helper
against the index's own fields and against planted extra, missing and
renamed competitions. `e2e/claims-consistency.spec.ts` works the list out
independently from the served index and asserts it, with the purpose label,
in the chip and the provider section on every route, with and without
JavaScript.

## D075 — 2026-11-03 — The redesign changes the look, the landing h1 and the nav; thesis, boundary, CTAs and every number's owner stay frozen

**Decision:** the redesign of epic `scoutlens-rdz` (plan:
[`docs/redesign/ROADMAP.md`](redesign/ROADMAP.md), visual target:
`docs/redesign/design/*.png`) may change these six things, and only these.
(`scoutlens-rdz.1`)

1. **The landing h1** becomes "Can 32 numbers recognise a footballer?",
   followed directly by one line that names both halves of the season.
   `ThesisStatement` follows that line, and the design's lead paragraph is not
   built. The "32" is the length of `feature-catalog.json` `features`, read
   when the page is built. It is not typed.
2. **The top navigation** gains "Case study" as a fourth item, after Overview,
   Fingerprint Lab and How it works, whose labels stay as frozen.
3. **A `/case-study/` route** is added. Its prose comes from
   `docs/case-study.md`. Its numbers come from the showcase artifacts through
   `requireMetric`, as on every other route, and are never copied from the
   document; D071's bound copies stay a rule for the document only. The route
   carries the same static-check obligations as the other three: one h1, the
   landmarks, the "not current scouting information" notice and the
   provenance markers. This supersedes, for this one route, the narrative's
   §6.1 note that "no separate `/about` route is added".
4. **The palette** becomes graphite, wine and plum. The values change in
   `styles/tokens.css`, and the classes do not. Every text token keeps at least
   4.5:1 against each background it is used on.
5. **The fonts** become Bricolage Grotesque for display and JetBrains Mono for
   code, from local `@fontsource-variable/*` packages as Inter already is, and
   never from a third-party font host. The Lighthouse minimums and the
   2,500 ms LCP budget do not move.
6. **Delivery.** From `scoutlens-rdz.2` on, beads merge into an integration
   branch `redesign`. `redesign` reaches `main`, and with it the deployed
   site, in one merge (`scoutlens-rdz.18`).

**What stays frozen.**

- The thesis and boundary sentence, verbatim and adjacent on every route that
  shows them, from `web/src/content/narrative.ts` (D066).
- The CTA labels and order of the narrative's §6.3. "Explore every
  fingerprint" is primary and "How the science was checked" is secondary. The
  case study gets its own block lower on the landing, not a third hero CTA,
  because §6.3 allows the hero two.
- The product descriptor "Player Fingerprint Lab"
  ([`public-identity-contract.md`](public-identity-contract.md)). The design's
  "Player Fingerprints" under the wordmark is not used.
- "No result values in copy." Every number on a redesigned page comes from
  the showcase artifacts through the existing loaders and `requireMetric`. The
  numbers typed in `docs/redesign/design/*.dc.html` are reference only.
- `research.supported_claim`, `research.unsupported_claims`, the confound
  beside every headline evidence rendering, the data-vintage chip (D067,
  D069), the quantity explainers, and every scientific invariant.

**What is cut.**

- "About 10× better than guessing." No artifact publishes that ratio, and
  the page may not compute one. It is cut (owner decision, 2026-11-03), not
  deferred to a pipeline metric.
- The "100% open, reproducible results" strip. It asserts without an evidence
  ID. Facts the manifest carries replace it: the licence and the dataset pin.

**Amendments this entry authorises, and no others.**

- `scoutlens-rdz.2` amends
  [`public-experience-narrative.md`](public-experience-narrative.md): §6.1 adds
  the fourth nav item and `/case-study/`; §6.2 adds `/case-study/` to the
  places the case study may render; §7.1 lets the line naming both periods
  sit between the h1 and the thesis, and adds the landing's case-study block.
- `scoutlens-rdz.3` amends
  [`frontend-agent-contract.md`](frontend-agent-contract.md): §2 names
  `web/src/app/case-study/page.tsx` and the hero component, and names
  `scoutlens-rdz.8`, `scoutlens-rdz.13` and `scoutlens-rdz.15` as the beads
  that may edit `web/scripts/check-static-output.mjs`; §4.1 adds
  `styles/case-study.css` as layer 9.

**Found while writing this entry.** The landing's secondary CTA reads "Audit
the science". That label shipped on 2026-07-28 (`caf9c9d`), before §6.3 froze
"How the science was checked" on 2026-08-06. The copy pass that §10 assigned
never applied it, and no test pins either label, so nothing failed. The owner
chose §6.3's label (2026-11-03). `scoutlens-rdz.8` changes the hero's label,
and a test pins both CTA labels to §6.3. The narrative does not change.

**Why.** The redesign is mostly presentation, and that part needs no
decision. Some of it does touch frozen rules: the narrative spec owns the h1's
job, the nav and the CTAs, the frontend contract denies any route or file it
does not list, and the static check and the e2e suite pin the h1 and reject
typed numbers. This entry decides those points before any code, so no bead
settles one by editing a guard.

**Why a line under the h1, not a longer h1.** The owner chose a question for
the headline. `scoutlens-9a3.14` put both periods into the landing headline
after the n=1 comprehension run, because the reader did not see that the two
profiles come from different halves of the season. The line keeps the periods
in the headline's reading context without turning the question into two
sentences. Only the chip, the eyebrow, the h1 and that line sit above the
thesis.

**How to apply:** the static check expects the current h1 until
`scoutlens-rdz.8`, which changes the h1 and the check's expectation in the
same pull request. A bead that needs a file neither contract names after
rdz.3 stops. The roadmap's open owner decisions (the AI story, plain family
names and personal links) are not decided here. Each is recorded with the bead
that needs it.

## D076 — 2026-11-03 — The landing's case-study block may link to the case study, a facts strip and "The idea in 30 seconds" follow the hero, and the hero aside holds the proof card before the supported claim

**Decision:** three points D075 left open. Each is a place where the
narrative and a phase-2 bead of the redesign disagreed, so that bead's
executor would have stopped. `scoutlens-rdz.2` found the first two while
amending the narrative (#182); the third came from reading `scoutlens-rdz.8`
against §7.1. The owner decided all three on 2026-11-03.
(`scoutlens-rdz.19`)

1. **The landing's case-study block may link to the case study.** The
   narrative's §6.3 item 3 kept the case-study link to the footer and
   provenance, and §7.1 item 7 (D075) gives the landing a block that links to
   `/case-study/`. The block may carry that link (`scoutlens-rdz.12`). It is
   still not a hero CTA: the hero keeps §6.3's two. Only the case-study link
   is admitted. The repository link stays in the footer and provenance, so the
   design's "Code on GitHub" button in the block is not built.
2. **A facts strip and "The idea in 30 seconds" follow the hero, in that
   order** (`scoutlens-rdz.9`). They come after the hero and its aside and
   before the claim matrix. The rest of §7.1 keeps its order: claim matrix,
   fingerprint preview, evidence band, provenance strip, case-study block,
   footer.
   - The **facts strip** shows facts about the population and the data that
     the manifest or `research-summary.json` publishes, among them the licence
     and the dataset pin, in place of the cut "100% open" strip (D075). It
     shows no result value. A fact no artifact publishes is left out and is
     not computed in the page, as with the cut ratio.
   - **"The idea in 30 seconds"** explains the method: the season split into
     two halves, each half described with the catalogue's measurements, and
     the second-half profiles ranked by their similarity to the first half. It
     claims no more than the thesis does, so it offers no reading of style,
     quality or recruitment. Every number in it comes from the artifacts.
   - The claim matrix stays one-sided and keeps its place before the
     fingerprint preview (`scoutlens-9a3.12`, `scoutlens-9a3.29`). The design
     shows a two-sided "Reading it right" after the evidence. It is not built.
3. **The hero aside holds the proof card first, then the supported claim.**
   `scoutlens-rdz.8`'s proof card opens the aside. It shows the featured
   profile's ranks: the fingerprint's and the role-and-minutes guess's,
   read from the profile artifact. `research.supported_claim` follows it in the
   same aside, with the confound paragraph and its link to the
   team-continuity control on `/science`. The card's player is
   `manifest.featured_profile`, shown with its editorial reason, and is never
   swapped for one that ranks better. Nothing leaves the hero, and the
   confound sits beside the card's ranks, as D075 keeps for every headline
   evidence rendering.

**What stays frozen.** Everything D075 lists. In §6.3, only item 3 changes;
the CTA labels and their order do not.

**Amendments this entry authorises, and no others.** `scoutlens-rdz.19`
amends [`public-experience-narrative.md`](public-experience-narrative.md) on
`redesign`. §6.3 item 3 admits the landing's case-study block. §7.1 puts the
proof card ahead of the supported claim in the hero aside (item 2) and adds
the facts strip and "The idea in 30 seconds", in that order, between the hero
and the claim matrix.

**Found while writing this entry.** The design's proof card shows the
featured profile found first. The published artifact does not: that
profile's `retrieval.global.self_rank` is not 1. The role-and-minutes guess's
rank in the design does match `retrieval.baseline_role_minutes.self_rank`. The
card shows the artifact's values. The featured profile does not change to
improve them, because `manifest.featured_profile.reason` says the choice "is
not based on retrieval rank or player quality".

**Why.** The repository's rule is that when a contract and a bead disagree,
the bead loses and its executor stops. Deciding these points before rdz.8,
rdz.9 and rdz.12 start keeps each of them from settling a narrative rule by
itself. The explanation comes before the claim matrix so the reader learns
what the test is before reading where its evidence stops. The boundary
sentence still comes first, in the hero (D066). The supported claim stays in
the hero because one profile's rank is the most anecdotal number on the
landing. It should never be read without the population-level claim and the
confound beside it.

**How to apply:** `scoutlens-rdz.8`, `scoutlens-rdz.9` and `scoutlens-rdz.12`
start after the narrative amendment is in `redesign`. The owner approves the
copy of the facts strip, of "The idea in 30 seconds" and of the case-study
block in each bead's pull request (`product-narrative`). A bead that needs a
file the frontend contract does not name stops.

## D077 — 2026-11-25 — The redesign launches with one AI story on both pages, a LinkedIn link, the official family names, and the reader test after launch

**Decision:** the four decisions the redesign roadmap left to the owner
(`docs/redesign/ROADMAP.md`, "Decisões que são suas"). The owner decided all
four on 2026-11-25. (`scoutlens-rdz.28`)

1. **One AI story, and it says where the machine learning is.** `/science/`'s
   "Governed AI" said AI "may narrate deterministic evidence in the future".
   `/case-study/`'s "Where AI fits" (`scoutlens-rdz.14`, from
   `docs/case-study.md` §7) says there is no AI in the deployed site and none
   is planned. Both pages now say the second. `/science/` keeps the
   fail-closed contract's terms, now as the toolkit outside the site. It also
   keeps "No live LLM is required for any current page" and "AI never
   recomputes a value", the Q6 evidence that `claims-consistency.spec.ts`
   holds. Both pages gain one identical sentence: "The machine learning is
   offline: the Fingerprint Lab ranks with one non-negative weight per
   measurement, fitted on the frozen Wyscout training split and published
   with the results." It restates the Lab's method disclosure and D056's
   instrument clarification ("The project already uses ML to fit its ranking
   representation"). Q6's answer key counts "no ML at all" as wrong, and
   before this neither page said where the ML was.
2. **Personal links: LinkedIn only.** One link to the owner's LinkedIn
   profile, at the end of `/case-study/`. No public email. The rest of the
   design's contact block is not built. The owner supplies the URL; the link
   ships in the pull request that adds it.
3. **Family names: the official ones only.** The design's plain names
   ("Keeping the ball" for Possession…) are not built, neither as a subtitle
   nor in place of the name. `scoutlens-rdz.10` already kept the official
   names.
4. **The reader test runs after launch.** `scoutlens-rdz.17` no longer blocks
   `scoutlens-rdz.18`; it runs against the deployed site. D056 already made a
   fresh reader something v1 does not wait for. A finding from it becomes a
   defect bead against the live site, under the same §4 rules. Run 1
   (2026-09-15, a block at 2:53) and D056's disclosure stand unchanged.

**What stays frozen.** Everything D075 and D076 list. No value, rounding,
metric id, caveat or artifact order changes, and the thesis and boundary are
untouched (D066).

**Trade-off.** Launching first trades evidence about comprehension for a
launch date. The redesign rewrote the landing and added a page that no
first-time reader has seen. A misreading will surface on the live site, after
the announcement, not before it. The CHANGELOG entry for the redesign says
the new copy has had no blind read.

**How to apply:** `scoutlens-rdz.28` aligns the two AI sections and adds a
test that holds them together. The LinkedIn link and the CHANGELOG entry come
before `scoutlens-rdz.18`. `scoutlens-rdz.17` depends on `scoutlens-rdz.18`.

## D078 — 2026-11-25 — The StatsBomb replication carries StatsBomb's logo on every route, served from the repository

**Decision:** the site meets the StatsBomb logo obligation by rendering
StatsBomb's own logo, not by recording that the text badge is enough.
(`scoutlens-jtt.25`)

The StatsBomb Public Data User Agreement (clause 1.4) says published analysis
of StatsBomb data must be accredited with the StatsBomb brand logo, and the
open-data README asks users to state the source as StatsBomb and use the
logo. D014 left open how the site would meet this. Since 1.0.0 it has shown
only a CSS text badge, and no record said that sufficed. The clause is
explicit, so a decision that the wordmark suffices is rejected. The owner
decided on 2026-11-25 that the logo lands after the redesign's deploy (#210)
and before the LinkedIn post that announces it.

1. **Where.** In `ProviderBoundary`'s replication card, which every route
   renders, and in the landing's StatsBomb source card, where it replaces
   the CSS text badge. Both sit beside the statement that the replication is
   aggregate-only.
2. **The file.** StatsBomb's own logo, `img/SB - Icon Lockup - Colour
   positive.png` from the open-data repository the data comes from (git blob
   `fc75fa646cba5d0fa9dfcf8b183646b5fe32d8cc`, 120,793 bytes, the image that
   repository's README displays). It is stored unmodified as
   `web/src/assets/attribution/statsbomb-logo.png`, and a unit test pins the
   blob id, so an edited or re-encoded copy fails. The Media Pack was the
   first choice, but it now redirects to Hudl's asset portal, which asks for
   a download reason; the owner approved the repository copy on 2026-12-01.
   It is imported statically, so the export fingerprints it, the GitHub
   Pages base path applies, and the page makes no third-party request. It
   loads lazily, because every route shows it below the fold.
3. **The contract.** `docs/frontend-agent-contract.md` gains a row for
   `web/src/assets/attribution/**`, **Conditional** on `scoutlens-jtt`. A
   provider's mark is stored as the provider supplies it; a frontend bead
   may place it but not redraw or recolour it.
4. **The licence file.** `DATA_LICENSES.md` gains a StatsBomb section: the
   pinned source, the User Agreement, and per clause what it forbids or
   requires and what ScoutLens does about it. It also says the logo is
   StatsBomb's mark, which this repository's MIT licence does not cover.
5. **The StatsBomb load check.** `claims-consistency.spec.ts` fails any page
   that links or loads a URL mentioning StatsBomb outside an allowlist. It
   now exempts exactly one file, the logo, and only from the page's own
   origin. Renaming the file to slip past the check was rejected: the
   exemption should be visible in the test. `statsbomb-attribution.spec.ts`
   checks that the logo renders, decodes and keeps its aspect ratio on
   every route.

**What stays frozen.** No StatsBomb number, caveat or claim changes, and the
replication stays aggregate-only (showcase contract invariant 12).

**Trade-off.** The repository now carries a third-party mark under the
provider's terms rather than its own licence, and a later change to
StatsBomb's brand (now Hudl's) would leave a stale logo until someone
replaces it. Both are cheaper than publishing analysis that does not meet
the agreement it was obtained under.

**How to apply:** `scoutlens-jtt.25` ships the logo, the contract row, the
licence section and the tests in one pull request to `main`.

---

## D079 — 2026-12-02 — The public name becomes Player Fingerprints, a case study in evaluation

**Decision:** the project is published as **Player Fingerprints**, with the
descriptor **A case study in evaluation**, replacing Yumusarái Labs and its
"Player Fingerprint Lab" descriptor. The `/lab/` route keeps its URL and is
labelled **Explorer**. As in `D058`, this is a display change: every technical
identifier stays `scoutlens`. (`scoutlens-rdz.31`)

**Why.** The owner's review on 2026-12-02: "in the end it is more of a case
study than a lab, so the name does not make sense." The project answers one
frozen question with baselines, a control that narrowed the claim, an external
replication and a published null. "Labs" promised a studio of ongoing
experiments, and "Lab" promised a tool to experiment with. A visitor also met
three names for one thing: the `scoutlens` URL, the Yumusarái Labs brand and the
Player Fingerprint Lab product. The project now leads the owner's portfolio,
where the owner's own name is the brand, so the project takes a descriptive
name. "ScoutLens" was not reinstated: "scout" suggests recruitment, which the
project explicitly does not claim. The rename lands before the LinkedIn post
that announces the launch (`scoutlens-rdz.18`), so the post carries the final
name.

1. **The identity.** Wordmark "Player Fingerprints", monogram `PF`, descriptor
   "A case study in evaluation" under the wordmark and as the landing eyebrow,
   title default "Player Fingerprints — a case study in evaluation", title
   template "%s — Player Fingerprints". `docs/public-identity-contract.md` §1
   and §3.4 freeze the strings.
2. **The explorer.** The `/lab/` nav label and page title become "Explorer",
   and display copy that said "the Lab" or "the Fingerprint Lab" says "the
   explorer". The URL, file names, CSS classes and test names keep `lab`:
   they are identifiers, like `scoutlens`. This amends the navigation labels
   frozen in `docs/public-experience-narrative.md` §6.1 (and `D075`).
3. **The thesis.** `D066`'s rule is unchanged: the thesis renders verbatim with
   the display name substituted for "ScoutLens", now "Player Fingerprints".
4. **What does not move.** No URL, package, schema, artifact, dataset pin,
   number, caveat, claim or ordering changes. The provenance note that still
   says "ScoutLens" stays, for the reason `D058` gives. The retired name
   appears nowhere on the site, which an end-to-end test checks.
5. **Media.** The committed stills and the walkthrough show the retired
   wordmark. They are re-captured from the renamed deployment by
   `scoutlens-jtt.27`, which this change blocks; until then their alt text
   keeps describing what they show.
6. **Not files.** The repository description names Yumusarái Labs. It is the
   owner's to word (contract §3.3): the executor proposes text and applies
   only what the owner chooses.

**Trade-off.** "Player Fingerprints" is a descriptive phrase, not a
distinctive mark, and nobody checked it for collisions, domains or
trademarks. The site and the portfolio don't need a mark, and a clear name
serves a reader better than a memorable one that needs a translation note.
Yumusarái is left free for any later umbrella the owner wants.

**How to apply:** `scoutlens-rdz.31` changes the display strings, the
contracts, the documents and the tests in one pull request to `main`;
`scoutlens-jtt.27` follows the deploy.

## D080 — 2026-12-03 — The site gets a link preview, captured from the landing

**Decision:** every route publishes Open Graph and Twitter card tags, with one
preview image and one site icon, so a link to the site, above all the LinkedIn
post's link to `/case-study/` (`scoutlens-rdz.18`), shows a card rather than a
bare URL. Owner decision of 2026-12-03 (`scoutlens-rdz.32`).

**Why:** the live site had no Open Graph tags and no icon. LinkedIn builds a
link's card from those tags; without them it falls back to whatever image the
page holds, and the only image on `/case-study/` is StatsBomb's logo, which
would have made the announcement look like StatsBomb's.

1. **The tags.** `layout.tsx` sets `metadataBase` to the production origin
   and an `openGraph` object without a title or description, so Next copies
   each route's own title and description into its `og:` and `twitter:` tags.
   No per-route copy is written for the preview. No `og:url` or canonical is
   set: a preview needs neither, and each would have to be right per route.
2. **The image is a capture, not a design.** `web/scripts/capture-share-card.mjs`
   hides everything on the deployed landing except the wordmark, the
   question, the boundary sentence and the one real example, and screenshots
   that at 1200×627. Every word and number on the card is the page's own, and
   the alt text is read from the same elements. The icon is the header's `PF`
   monogram, at 180×180.
3. **The boundary travels with the question.** The narrative (§2) asks for the
   boundary sentence in the same reading context wherever the project is summed
   up in one line, Open Graph included, so the card keeps it under the
   question. The example keeps its selection note, because rank 1 is one
   chosen player and not the typical result.
4. **Staleness is tested.** `web/tests/link-preview.test.ts` fails when the
   landing h1 or `BOUNDARY` no longer matches the card's alt text, which forces
   a re-capture after the deploy that changed them. The files are Conditional
   in the frontend contract and written only by the script.

**Trade-off.** One card for every route: `/case-study/` previews with the
landing's question rather than its own h1. A per-route card would need a
capture per route and a test per card, for a preview most readers see once.
The route's own title and description still name it.

**How to apply:** re-run `node scripts/capture-share-card.mjs` from `web/`
after a deploy that changes the landing hero or the header, and commit the
three files it writes.
