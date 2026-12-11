import Link from "next/link";

import { showcasePublicUrl } from "@/contracts/showcase-repository";
import type {
  ResearchExperiment,
} from "@/contracts/generated/showcase";
import {
  caveatsFor,
  formatMetric,
  formatMetricInterval,
  requireMetric,
  type ShowcaseStory,
} from "@/content/showcase-story";
import { explainMetric } from "@/content/evidence-explanations";
import { providerLabel } from "@/content/provenance";
import { metricTag, QuantityGlossary, quantityTag } from "@/components/quantity-glossary";
import { StatsBombLogo } from "@/components/data-provenance";
import type {
  AnyResearchSummaryArtifact,
} from "@/contracts/showcase-repository";

const repositoryRoot = "https://github.com/grunobuide/scoutlens/blob/main/";

function repositoryHref(path: string): string {
  const [filePath, fragment] = path.split("#", 2);
  return `${repositoryRoot}${filePath ?? path}${fragment === undefined ? "" : `#${fragment}`}`;
}

interface ExperimentCardProps {
  experiment: ResearchExperiment;
  research: AnyResearchSummaryArtifact;
  metricIds?: ReadonlyArray<string>;
  /**
   * `scoutlens-rdz.11`: the shown metrics drawn on the shared 0–1 scale. The
   * caller names them because the artifact cannot: a difference of two MRRs
   * carries the same `mrr` unit as an MRR, and a difference is not a place on
   * the "how high the true profile lands" axis.
   */
  scaledMetricIds?: ReadonlyArray<string>;
  emphasis?: "default" | "warning" | "signal";
}

/** The axis every scaled card shares, so a bar means the same length in each. */
const SCALE_TICKS = [0, 0.25, 0.5, 0.75, 1] as const;

function formatTick(tick: number): string {
  return tick === 0 || tick === 1 ? String(tick) : tick.toFixed(2);
}

export function ExperimentCard({
  experiment,
  research,
  metricIds,
  scaledMetricIds,
  emphasis = "default",
}: ExperimentCardProps) {
  const metrics = metricIds?.map((metricId) => requireMetric(experiment, metricId)) ?? experiment.metrics;
  const caveats = caveatsFor(research, experiment);
  // Fail closed, like `requireMetric`: a scaled metric the card does not show,
  // or one that is not a reciprocal-rank score inside the axis, stops the
  // static build instead of drawing a bar that means something else.
  const scaled = new Set(
    (scaledMetricIds ?? []).map((metricId) => {
      const metric = requireMetric(experiment, metricId);
      if (!metrics.includes(metric)) {
        throw new Error(`Scaled metric ${metricId} is not shown on ${experiment.experiment_id}`);
      }
      if (metric.unit !== "mrr" || metric.value < 0 || metric.value > 1) {
        throw new Error(`Scaled metric ${metricId} on ${experiment.experiment_id} is not an MRR in [0, 1]`);
      }
      return metric.metric_id;
    }),
  );
  const scaledClass = scaled.size === 0 ? "" : " experiment-card--scaled";

  return (
    // `scoutlens-9a3.32`: an explained scope like the Lab's sections - every
    // metric value carries its tag and its explanation sits in the same card.
    // The population line is the artifact's description of who was measured,
    // so its counts are context, not results.
    <article className={`experiment-card experiment-card--${emphasis}${scaledClass}`} data-quantity-scope>
      <header className="experiment-card__header">
        <p className="experiment-card__provider">{providerLabel(experiment.provider)}</p>
        <h3>{experiment.title}</h3>
        <p data-context="population">{experiment.population}</p>
      </header>
      {scaled.size === 0 ? null : (
        // The axis is a reading aid for the bars. The values themselves are
        // printed as text in each row, so assistive technology skips both.
        <div className="experiment-scale" aria-hidden="true" data-context="scale">
          <div className="experiment-scale__ticks">
            {SCALE_TICKS.map((tick) => (
              <span key={tick} style={{ left: `${tick * 100}%` }}>
                {formatTick(tick)}
              </span>
            ))}
          </div>
        </div>
      )}
      <dl className="experiment-metrics">
        {metrics.map((metric) => {
          const interval = formatMetricInterval(metric);
          // Fail closed (`scoutlens-9a3.19`): this used to catch the resolver's
          // throw and render the number with no explanation. A metric the
          // registry cannot explain now stops the static build instead.
          // `scoutlens-9a3.25`: as this experiment computed it - one metric id can
          // mean a different population or feature set on another card.
          const explanation = explainMetric(metric, experiment.experiment_id);
          const tag = metricTag({ experiment, metric });
          // The whole entry is the metric's: its label can carry a count of its
          // own ("32-feature cosine MRR"), and its value and interval are it.
          return (
            <div key={metric.metric_id} data-metric={tag}>
              <dt>{metric.label}</dt>
              {/*
                `scoutlens-rdz.11`: the bar sits before the value so the row
                reads bar, then number, as the axis above it does. It is
                hidden from assistive technology and carries no text, so the
                reading order of label, value, interval is unchanged.
              */}
              {scaled.has(metric.metric_id) ? (
                <dd className="experiment-metric__bar" aria-hidden="true">
                  <span style={{ width: `${metric.value * 100}%` }} />
                </dd>
              ) : null}
              <dd className="experiment-metric__value">{formatMetric(metric)}</dd>
              {interval === null ? null : <dd className="experiment-metric__interval">95% CI: {interval}</dd>}
              <dd className="experiment-metric__explanation" data-metric-explainer={tag}>
                {/*
                  `scoutlens-9a3.25`: all five parts of the record. This showed the
                  meaning and the boundary only; how the number was computed, which
                  way is better and where the method is written down stayed in the
                  registry with no reader.
                */}
                <details>
                  <summary>What this means</summary>
                  <p>{explanation.plain_meaning}</p>
                  <p className="experiment-metric__computation">{explanation.calculation_summary}</p>
                  <p className="experiment-metric__scale">{explanation.scale_direction}</p>
                  <p className="experiment-metric__boundary">{explanation.interpretation_boundary}</p>
                  <p className="experiment-metric__source">
                    <a href={repositoryHref(explanation.source_link)}>
                      Method: {explanation.source_link.split("#", 1)[0]?.replace(/^docs\//, "")}
                    </a>
                  </p>
                </details>
              </dd>
            </div>
          );
        })}
      </dl>
      {/* The artifact's conclusion; a count in it ("32-feature") describes the design. */}
      <p className="experiment-card__conclusion" data-context="design">
        {experiment.conclusion}
      </p>
      <div className="caveat-stack" aria-label="Interpretation boundaries">
        {caveats.map((caveat) => (
          <p className={`caveat caveat--${caveat.severity}`} key={caveat.code}>
            <span>{caveat.severity}</span>
            {caveat.message}
          </p>
        ))}
      </div>
      <p className="evidence-links">
        <a href={repositoryHref(experiment.report_url)}>Read method</a>
        <a href={repositoryHref(experiment.source_artifact)}>Inspect artifact</a>
      </p>
    </article>
  );
}

export function ClaimsMatrix({ research }: { research: AnyResearchSummaryArtifact }) {
  return (
    // `scoutlens-9a3.12`: this section used to restate `supported_claim` verbatim,
    // under the same "Supported claim" label the hero aside had used four blocks
    // earlier. A reader who has just re-read the same sentence under the same
    // heading has been told, structurally, that this region is repetition — and
    // what sits immediately after it is the boundary. Run 1 skimmed straight past
    // and could not name a single unsupported claim. The hero still carries the
    // claim and its confound; this section now does one job.
    <section className="claims-matrix" aria-labelledby="claims-heading">
      <div className="claims-matrix__unsupported">
        <p className="eyebrow">Not supported</p>
        <h2 id="claims-heading">Where the evidence stops</h2>
        <ul>
          {research.unsupported_claims.map((claim) => (
            <li key={claim}>{claim}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** The preview's percentile axis: the two ends and the middle of the cohort. */
const PERCENTILE_TICKS = [0, 50, 100] as const;

export function FingerprintPreview({ story }: { story: ShowcaseStory }) {
  const profile = story.featuredProfile;
  const periodA = profile.periods.a;
  const periodB = profile.periods.b;

  return (
    <section className="fingerprint-section shell" aria-labelledby="fingerprint-heading" data-quantity-scope>
      <div className="section-heading section-heading--fingerprint">
        <div>
          <p className="eyebrow">A real A/B fingerprint</p>
          <h2 id="fingerprint-heading">The shape persists while the matches change.</h2>
        </div>
        <div className="fingerprint-context">
          <p className="fingerprint-context__name">{story.featuredName}</p>
          <p>
            {story.featuredTeam} · {profile.identity.role} · {profile.identity.competition.name}
          </p>
          {/* `scoutlens-9a3.32`: who the percentiles are among - context, not a result. */}
          <p data-context="population">
            Percentiles within {profile.cohort.within_role_profile_count.toLocaleString("en-US")} {profile.identity.role.toLowerCase()} profiles; at least {profile.cohort.minutes_threshold_per_period} minutes in each half.
          </p>
        </div>
      </div>

      <div className="fingerprint-card">
        <div className="fingerprint-legend" aria-label="Fingerprint periods">
          <span><i className="period-dot period-dot--a" />A · {periodA.label}</span>
          <span><i className="period-dot period-dot--b" />B · {periodB.label}</span>
        </div>
        <div className="fingerprint-plot">
          {/* `scoutlens-rdz.10`: one percentile axis for every row, like the
              evidence cards' shared scale. A reading aid only: each row prints
              its two values as text, so assistive technology skips it. */}
          <div className="fingerprint-axis" aria-hidden="true" data-context="scale">
            <div className="fingerprint-axis__ticks">
              {PERCENTILE_TICKS.map((tick) => (
                <span key={tick} style={{ left: `${tick}%` }}>
                  {tick}
                </span>
              ))}
            </div>
          </div>
          {story.fingerprintFeatures.map((feature) => (
            <div className="fingerprint-row" key={feature.featureId}>
              <div>
                <span>{feature.label}</span>
                <small data-context="count">{feature.family}</small>
              </div>
              {/* A dumbbell: A and B on one track, joined by the distance
                  between them. B is drawn last, so it sits on top. */}
              <div className="fingerprint-track">
                <span
                  aria-hidden="true"
                  className="fingerprint-span"
                  style={{
                    left: `${Math.min(feature.periodA, feature.periodB)}%`,
                    width: `${Math.abs(feature.periodA - feature.periodB)}%`,
                  }}
                />
                <span
                  aria-hidden="true"
                  className="fingerprint-mark fingerprint-mark--a"
                  style={{ left: `${feature.periodA}%` }}
                />
                <span
                  aria-hidden="true"
                  className="fingerprint-mark fingerprint-mark--b"
                  style={{ left: `${feature.periodB}%` }}
                />
              </div>
              <p data-quantity={quantityTag("family_average_percentile")}>
                <span>{feature.periodA.toFixed(0)}</span>
                <span aria-hidden="true" className="fingerprint-arrow">→</span>
                <span>{feature.periodB.toFixed(0)}</span>
              </p>
            </div>
          ))}
        </div>
        <QuantityGlossary ids={["family_average_percentile"]} />
        <p className="fingerprint-footnote" data-context="population">
          Family averages across all {story.manifest.population.feature_count} descriptive features, not quality scores. Period A covers {periodA.match_count} matches; period B covers {periodB.match_count}.
        </p>
      </div>
    </section>
  );
}

export function ProvenanceDrawer({ story }: { story: ShowcaseStory }) {
  const artifactLinks = [...new Set(story.research.experiments.map((item) => item.source_artifact))];
  const reportLinks = [...new Set(story.research.experiments.map((item) => item.report_url))];

  return (
    <section className="provenance-section" aria-labelledby="sources-heading">
      <div className="source-grid">
        <article>
          {/* `scoutlens-9a3.26`: the typed table, not a second spelling of it. */}
          <p className="source-mark">{providerLabel(story.manifest.source.provider)}</p>
          <h2 id="sources-heading">Public event data, aggregate profiles</h2>
          <p>{story.manifest.source.citation}</p>
          <p>
            <a href={story.manifest.source.source_url}>Canonical source</a>{" · "}
            <a href={story.manifest.source.licence_url}>{story.manifest.source.licence}</a>
          </p>
        </article>
        <article>
          {/* `scoutlens-jtt.25` (D078): StatsBomb's logo replaces the text badge that stood in for it. */}
          <StatsBombLogo />
          <h2>Aggregate replication only</h2>
          <p>
            StatsBomb Open Data results are published as aggregate analysis. Raw and per-player data are not redistributed; the User Agreement also restricts commercial use.
          </p>
          <p>
            <a href="https://github.com/statsbomb/open-data">Official repository</a>{" · "}
            <a href="https://github.com/statsbomb/open-data/blob/master/LICENSE.pdf">User Agreement</a>
          </p>
        </article>
      </div>

      <details className="provenance-drawer" open>
        <summary>Audit the full provenance chain</summary>
        <div className="provenance-drawer__content">
          <div>
            <h3>Published contract</h3>
            <ul>
              <li><a href={`${showcasePublicUrl()}manifest.json`}>Versioned manifest</a></li>
              <li><a href={`${showcasePublicUrl()}research-summary.json`}>Research summary</a></li>
              <li><a href={`${showcasePublicUrl()}feature-catalog.json`}>Feature catalog</a></li>
              <li><a href={repositoryHref(story.manifest.producer.config_path)}>Frozen experiment config</a></li>
            </ul>
          </div>
          <div>
            <h3>Result artifacts</h3>
            <ul>
              {artifactLinks.map((path) => <li key={path}><a href={repositoryHref(path)}>{path}</a></li>)}
            </ul>
          </div>
          <div>
            <h3>Research decisions</h3>
            <ul>
              {/*
                `scoutlens-9a3.23`: the ledger every report cites by D-number was
                linked from nowhere on /science.
              */}
              <li><a href={repositoryHref("docs/decisions-log.md")}>docs/decisions-log.md (every numbered decision)</a></li>
              {reportLinks.map((path) => <li key={path}><a href={repositoryHref(path)}>{path}</a></li>)}
            </ul>
          </div>
        </div>
      </details>
      <p className="provenance-version">Dataset pin: <code>{story.manifest.dataset_version}</code></p>
      <p className="provenance-cta"><Link href="/lab/">Explore every fingerprint</Link></p>
    </section>
  );
}
