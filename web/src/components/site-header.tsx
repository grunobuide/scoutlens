import Link from "next/link";

/**
 * Narrative §6.1's three frozen labels. D075 adds "Case study" as a fourth
 * item; `scoutlens-rdz.13` adds it here in the pull request that creates
 * `/case-study/`, so the link and its route land together (owner decision,
 * 2026-11-09, `scoutlens-rdz.7`). `public-identity.spec.ts` requires every
 * §6.1 item whose route the export has. D079 (`scoutlens-rdz.31`) relabels
 * `/lab/` "Explorer": the project is a case study, and the route is where its
 * evidence is explored. The URL stays, because deep links point at it.
 */
const navigation = [
  { href: "/", label: "Overview" },
  { href: "/lab/", label: "Explorer" },
  { href: "/science/", label: "How it works" },
  { href: "/case-study/", label: "Case study" },
] as const;

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="shell site-header__inner">
        {/* D075: the descriptor sits under the wordmark, outside the home
            link, so the link's name stays the brand alone. D079: the brand is
            the project's own name and the descriptor says what it is. */}
        <div className="site-brand">
          <Link className="wordmark" href="/" aria-label="Player Fingerprints home">
            <span className="wordmark__mark" aria-hidden="true">
              PF
            </span>
            <span>Player Fingerprints</span>
          </Link>
          <p className="site-brand__descriptor">A case study in evaluation</p>
        </div>
        <nav aria-label="Primary navigation">
          <ul className="site-nav">
            {navigation.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
