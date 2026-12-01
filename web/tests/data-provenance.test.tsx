import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DataVintageBadge, ProviderBoundary } from "@/components/data-provenance";
import {
  REDISTRIBUTION_SUMMARY,
  competitionCountries,
  competitionScope,
  datasetCompetitions,
  providerLabel,
} from "@/content/provenance";
import { ProvenanceDrawer } from "@/components/research-story";
import { loadShowcaseStory } from "@/content/load-showcase-story";
import type {
  Competition,
  Manifest,
  PlayerIndexArtifact,
  ResearchSummaryArtifact,
} from "@/contracts/generated/showcase-v2";

// `scoutlens-9a3.22`: the dataset the payload pin names, not v1 - this file
// read v1 while the site served v2, and its pin literal below named a v1
// dataset two re-exports old.
const PIN = JSON.parse(readFileSync(resolve("..", "config", "showcase-payload-pack.json"), "utf8")) as {
  schema_version: string;
  dataset_version: string;
};
const PUBLISHED_ROOT = resolve("..", "public", "showcase", `v${PIN.schema_version.split(".")[0]}`);
const COMPONENT_SOURCE = resolve("src", "components", "data-provenance.tsx");

async function loadManifest(): Promise<Manifest> {
  return JSON.parse(await readFile(resolve(PUBLISHED_ROOT, "manifest.json"), "utf8")) as Manifest;
}

async function loadResearch(): Promise<ResearchSummaryArtifact> {
  return JSON.parse(await readFile(resolve(PUBLISHED_ROOT, "research-summary.json"), "utf8")) as ResearchSummaryArtifact;
}

async function loadIndex(): Promise<PlayerIndexArtifact> {
  return JSON.parse(await readFile(resolve(PUBLISHED_ROOT, "players.index.json"), "utf8")) as PlayerIndexArtifact;
}

/** The competitions the way the pages get them: the index, checked against the manifest. */
async function loadCompetitions(manifest: Manifest): Promise<ReadonlyArray<Competition>> {
  return datasetCompetitions(manifest.population.domestic_competition_ids, (await loadIndex()).profiles);
}

// Values that must never appear as literals in the component source — they
// belong to the artifact, not the module. Checked against the .tsx file, not
// rendered markup (rendered output legitimately shows the artifact's own season).
const HARD_CODED_PRODUCTION_VALUES = [
  "2017/18",
  "1257",
  "1,257",
  "450",
  PIN.dataset_version,
  PIN.dataset_version.split("-").at(-1) ?? PIN.dataset_version,
];

/** Rendered text, without the separators React puts between adjacent text nodes. */
function text(html: string): string {
  return html.replaceAll("<!-- -->", "");
}

async function assertSourceHasNoHardCodedValues(): Promise<void> {
  const source = await readFile(COMPONENT_SOURCE, "utf8");
  for (const value of HARD_CODED_PRODUCTION_VALUES) {
    expect(source, `data-provenance.tsx must not hard-code "${value}"`).not.toContain(
      `"${value}"`,
    );
  }
}

describe("scoutlens-9a3.3 data provenance presentation", () => {
  it("keeps production season, population and version values out of the component source", async () => {
    await assertSourceHasNoHardCodedValues();
  });

  it("renders the concise vintage badge from manifest fields only", async () => {
    const manifest = await loadManifest();
    const competitions = await loadCompetitions(manifest);
    const html = renderToStaticMarkup(<DataVintageBadge manifest={manifest} competitions={competitions} />);

    expect(html).toContain("Historical reproducible benchmark");
    expect(html).toContain(manifest.source.season);
    // `scoutlens-9a3.20`: whose data, and who counts, at the first point of
    // interpretation - not only in the provider section after every result.
    expect(html).toContain(`data-vintage__provider">${providerLabel(manifest.source.provider)}<`);
    expect(text(html)).toContain(
      `at least ${manifest.population.minutes_threshold_per_period} minutes in each half`,
    );
    // `scoutlens-9a3.26` (D069): the competition scope and the licence boundary.
    // `scoutlens-9a3.33` (D074): and which competitions - their countries.
    expect(text(html)).toContain(
      `data-vintage__scope">${manifest.population.domestic_competition_ids.length} domestic competitions: ` +
        `${competitions.map((competition) => competition.country).join(", ")}<`,
    );
    expect(html).toContain(`data-vintage__redistribution">${REDISTRIBUTION_SUMMARY}<`);
    expect(html).toContain(manifest.dataset_version);
    expect(html).toContain(manifest.source.licence);

    expect(html).not.toContain("live");
    expect(html).not.toContain("current season");
  });

  it("renders the provider boundary distinguishing Wyscout from aggregate StatsBomb", async () => {
    const manifest = await loadManifest();
    const research = await loadResearch();
    const competitions = await loadCompetitions(manifest);
    const html = renderToStaticMarkup(
      <ProviderBoundary manifest={manifest} research={research} competitions={competitions} />,
    );

    expect(html).toContain("Primary evidence");
    expect(html).toContain("External replication");
    expect(html).toContain("aggregate results only");
    expect(html).toContain("not current scouting information");
    expect(text(html)).toContain("does not guarantee that historical results transfer to today&#x27;s football");
    expect(html).toContain(manifest.source.licence);
    // `scoutlens-9a3.22`: the note is the manifest's, verbatim, and a sentence
    // of its own - it was glued to the line before it ("aggregates:ScoutLens").
    expect(text(html)).toContain(`Published under ${manifest.source.licence}. ${manifest.source.redistribution_note}`);
    expect(html).toContain(manifest.source.source_url);
    expect(html).toContain(manifest.source.licence_url);
    // `scoutlens-9a3.33`: on /lab this section is the provenance audit, and it
    // never named the provider.
    expect(text(html)).toContain(`Provider: ${providerLabel(manifest.source.provider)}.`);
  });

  it("surfaces competition scope, eligibility threshold and population from the manifest", async () => {
    const manifest = await loadManifest();
    const research = await loadResearch();
    const competitions = await loadCompetitions(manifest);
    const html = renderToStaticMarkup(
      <ProviderBoundary manifest={manifest} research={research} competitions={competitions} />,
    );

    // `scoutlens-9a3.22`: as the rest of the site prints them - a grouped count,
    // "player × competition" and "period A / B" - and with no glued or doubled
    // punctuation: the section read "et al..", "1257 player competition",
    // "period a / b" and "scouting informationand".
    const rendered = text(html);
    const { population } = manifest;
    expect(rendered).toContain(
      `Scope: ${population.profile_count.toLocaleString("en-US")} ${population.analytical_unit.replaceAll("_", " × ")} profiles` +
        ` across ${population.domestic_competition_ids.length} domestic competitions` +
        ` (${competitions.map((competition) => competition.name).join(", ")}), split into period ` +
        `${population.chronological_periods.map((period) => period.toUpperCase()).join(" / ")}.`,
    );
    expect(rendered).toContain(`at least ${population.minutes_threshold_per_period} minutes per period`);
    expect(rendered).toContain("not current scouting information</strong> and does not");
    expect(rendered).not.toMatch(/[^.]\.\.(?!\.)/);
  });

  it("names a provider only from the typed table, and refuses one it does not know", () => {
    expect(providerLabel("wyscout_pappalardo")).toBe("Wyscout / Pappalardo");
    expect(providerLabel("statsbomb_open_data")).toBe("StatsBomb Open Data");
    expect(() => providerLabel("some_new_provider")).toThrow(/No display name/);
    expect(() => providerLabel("toString")).toThrow(/No display name/);
  });

  it("does not claim Wyscout attribution when the primary provider is not Wyscout", async () => {
    const manifest = await loadManifest();
    const research = await loadResearch();
    const corrupted = JSON.parse(JSON.stringify(manifest)) as Manifest;
    corrupted.source.provider = "statsbomb_open_data" as Manifest["source"]["provider"];
    const html = renderToStaticMarkup(
      <ProviderBoundary manifest={corrupted} research={research} competitions={await loadCompetitions(manifest)} />,
    );
    expect(html).not.toContain("Pappalardo et al.");
  });

  it("is keyboard and no-JavaScript safe: no essential provenance hidden behind interaction", async () => {
    const manifest = await loadManifest();
    const research = await loadResearch();
    const competitions = await loadCompetitions(manifest);
    const badge = renderToStaticMarkup(<DataVintageBadge manifest={manifest} competitions={competitions} />);
    const boundary = renderToStaticMarkup(
      <ProviderBoundary manifest={manifest} research={research} competitions={competitions} />,
    );

    expect(badge).not.toContain("<button");
    expect(badge).not.toContain("onclick");
    expect(boundary).not.toContain("title=");
    expect(boundary).not.toContain("onmouseover");
  });

  it("route variants agree on provider and vintage facts", async () => {
    // `scoutlens-rdz.8`: the landing's hero, and the chip with it, is its own
    // component, so the route's source is the page plus that component.
    const landing =
      (await readFile(resolve("src", "app", "page.tsx"), "utf8")) +
      (await readFile(resolve("src", "components", "landing-hero.tsx"), "utf8"));
    const science = await readFile(resolve("src", "app", "science", "page.tsx"), "utf8");
    const lab = await readFile(resolve("src", "app", "lab", "page.tsx"), "utf8");

    for (const page of [landing, science, lab]) {
      expect(page).toContain("DataVintageBadge");
      expect(page).toContain("ProviderBoundary");
    }
    expect(landing).toContain(`manifest={story.manifest}`);
    expect(science).toContain(`manifest={story.manifest}`);
    expect(lab).toContain(`manifest={story.manifest}`);
  });

  it("the provider section links on to the full replication and its limits", async () => {
    // Renamed by `scoutlens-9a3.26`: this rendered ProviderBoundary under a
    // title about the provenance drawer, which no test rendered at all.
    const manifest = await loadManifest();
    const research = await loadResearch();
    const competitions = await loadCompetitions(manifest);
    const html = renderToStaticMarkup(
      <ProviderBoundary manifest={manifest} research={research} competitions={competitions} />,
    );
    expect(html).toContain(`href="/science"`);
  });

  // `scoutlens-jtt.25` (D078): StatsBomb's User Agreement (clause 1.4) asks for
  // its logo on published analysis. The git blob id of
  // `img/SB - Icon Lockup - Colour positive.png` in StatsBomb's open-data
  // repository, as its contents API reported it on 2026-12-01.
  const STATSBOMB_LOGO_BLOB = "fc75fa646cba5d0fa9dfcf8b183646b5fe32d8cc";

  it("stores StatsBomb's logo exactly as StatsBomb publishes it", () => {
    const bytes = readFileSync(resolve("src", "assets", "attribution", "statsbomb-logo.png"));
    const blob = createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
    expect(blob).toBe(STATSBOMB_LOGO_BLOB);
  });

  it("credits the replication with StatsBomb's logo in the boundary and the drawer", async () => {
    const manifest = await loadManifest();
    const research = await loadResearch();
    const competitions = await loadCompetitions(manifest);
    const boundary = renderToStaticMarkup(
      <ProviderBoundary manifest={manifest} research={research} competitions={competitions} />,
    );
    const drawer = renderToStaticMarkup(<ProvenanceDrawer story={await loadShowcaseStory()} />);

    for (const html of [boundary, drawer]) {
      const images = html.match(/<img [^>]*>/g) ?? [];
      expect(images).toHaveLength(1);
      const [logo] = images;
      expect(logo).toContain(`alt="StatsBomb"`);
      // The site's own copy, at the file's own size; nothing hotlinked.
      expect(logo).toContain(`src="/_next/static/media/statsbomb-logo.png"`);
      expect(logo).toContain(`width="5885"`);
      expect(logo).toContain(`height="943"`);
      expect(logo).toContain(`loading="lazy"`);
    }
    // The logo sits in the replication card, not beside the primary evidence.
    expect(boundary.indexOf("<img")).toBeGreaterThan(boundary.indexOf("provider-boundary__card--replication"));
    // The CSS text badge it replaces is gone.
    expect(drawer).not.toContain("source-mark--statsbomb");

    // With no StatsBomb experiment there is no replication to credit. (The
    // contract types the list as at least eight experiments; this test only
    // needs the provider check to see none.)
    const wyscoutOnly = {
      ...research,
      experiments: research.experiments.filter(
        (experiment) => experiment.provider !== "statsbomb_open_data",
      ) as typeof research.experiments,
    };
    expect(
      renderToStaticMarkup(
        <ProviderBoundary manifest={manifest} research={wyscoutOnly} competitions={competitions} />,
      ),
    ).not.toContain("<img");
  });

  it("renders the provenance drawer from the artifacts, provider name included", async () => {
    const story = await loadShowcaseStory();
    const html = text(renderToStaticMarkup(<ProvenanceDrawer story={story} />));
    // The typed table's name, not a second spelling of it.
    expect(html).toContain(`<p class="source-mark">${providerLabel(story.manifest.source.provider)}</p>`);
    expect(html).toContain(story.manifest.source.citation.replaceAll("&", "&amp;").replaceAll("'", "&#x27;"));
    expect(html).toContain(`href="${story.manifest.source.source_url}"`);
    expect(html).toContain(`href="${story.manifest.source.licence_url}"`);
    expect(html).toContain("docs/decisions-log.md");
    expect(html).toContain(story.manifest.dataset_version);
    // Every result artifact the research summary cites is one link away.
    for (const experiment of story.research.experiments) {
      expect(html).toContain(experiment.source_artifact);
    }
  });

  it("says in the chip only what the manifest's redistribution note says (D069)", async () => {
    // The chip cannot quote the note (it names the repository; the identity
    // contract allows that once per page), so it summarises it. The summary is
    // only true while the note says both halves of it.
    const manifest = await loadManifest();
    expect(REDISTRIBUTION_SUMMARY).toBe("aggregates only, no raw rows");
    expect(manifest.source.redistribution_note).toMatch(/aggregates only/i);
    expect(manifest.source.redistribution_note).toMatch(/raw provider rows remain excluded/i);
    expect(competitionScope(1)).toBe("1 domestic competition");
    expect(competitionScope(manifest.population.domestic_competition_ids.length)).toMatch(/^\d+ domestic competitions$/);
  });

  it("names exactly the competitions the published index covers, and as many as the manifest declares", async () => {
    // `scoutlens-9a3.33` (D074). Recomputed here from the index's own fields,
    // so the helper is checked against the data rather than against itself.
    const manifest = await loadManifest();
    const index = await loadIndex();
    const competitions = await loadCompetitions(manifest);

    const names = new Set(index.profiles.map((profile) => profile.competition.name));
    expect(new Set(competitions.map((competition) => competition.name))).toEqual(names);
    expect(competitions).toHaveLength(manifest.population.domestic_competition_ids.length);
    expect(competitions.map((competition) => competition.id).sort((a, b) => a - b)).toEqual(
      [...manifest.population.domestic_competition_ids].sort((a, b) => a - b),
    );
    const countries = competitions.map((competition) => competition.country);
    expect(countries).toEqual([...countries].sort((a, b) => a.localeCompare(b, "en")));
    expect(competitionCountries(competitions)).toBe(countries.join(", "));
    // Two competitions in one country name it once; the count stays theirs.
    const [first, second] = competitions;
    if (first !== undefined && second !== undefined) {
      expect(competitionCountries([first, { ...second, country: first.country }])).toBe(first.country);
    }
  });

  it("refuses an index that does not cover exactly the manifest's competitions", async () => {
    const manifest = await loadManifest();
    const { profiles } = await loadIndex();
    const ids = manifest.population.domestic_competition_ids;
    const [first, ...rest] = profiles;
    if (first === undefined) {
      throw new Error("the published index is empty");
    }

    // A competition the manifest does not declare.
    const planted = { competition: { id: 999_999, name: "Planted league", country: "Nowhere" } };
    expect(() => datasetCompetitions(ids, [...profiles, planted])).toThrow(/manifest declares/);
    // One the manifest declares and the index lacks.
    const missing = profiles.filter((profile) => profile.competition.id !== first.competition.id);
    expect(() => datasetCompetitions(ids, missing)).toThrow(/manifest declares/);
    // One id named two ways.
    const renamed = { competition: { ...first.competition, name: `${first.competition.name} (renamed)` } };
    expect(() => datasetCompetitions(ids, [...rest, first, renamed])).toThrow(/named two ways/);
  });
});
