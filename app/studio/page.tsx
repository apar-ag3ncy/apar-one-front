import type { Metadata } from "next";
import Link from "next/link";
import { UiIcon } from "@/components/ui/icon";
import { studioLines, studioMap } from "@/lib/studio-location";
import styles from "./studio.module.css";

export const metadata: Metadata = {
  title: "Studio - APAR AGENTIVE CREACY",
  description: "Meet APĀR, a Mumbai branding and digital marketing studio founded by Preyansh Vora. Find our team, open roles and Vile Parle East studio.",
};

export default function StudioPage() {
  return (
    <main className={`wrap ${styles.page}`}>
      <section className={styles.intro} aria-labelledby="studio-title">
        <header>
          <span className="eyebrow"><i className="dot" aria-hidden="true" /> Studio</span>
          <h1 id="studio-title" className={`display ${styles.title}`}>Inside <em>APĀR.</em></h1>
          <p className={styles.lead}>We’re a branding and digital marketing studio in Mumbai. We shape how a brand looks in a shop, in a campaign and on a phone screen.</p>
          <Link className={styles.link} href="/what-we-do">What we do <UiIcon name="arrow-right" /></Link>
        </header>
        <figure className={styles.project}>
          <Link href="/work/chheda" aria-label="View the Chheda Jewellers case study">
            {/* Serve the existing art-directed campaign files at their native ratio. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/work/featured/chheda-heritage.webp"
              srcSet="/work/featured/chheda-heritage-480.webp 480w, /work/featured/chheda-heritage-960.webp 960w, /work/featured/chheda-heritage.webp 1600w"
              sizes="(max-width: 760px) 90vw, 48vw" width={1600} height={1067}
              alt="Bridal portrait from Chheda Jewellers’ heritage collection" />
          </Link>
          <figcaption>Chheda Jewellers · Heritage collection</figcaption>
        </figure>
      </section>

      <div className={styles.details}>
        <section>
          <h2>The team</h2>
          <p>Preyansh Vora founded APĀR. Our team brings strategy, design and production together for jewellery houses and other brands.</p>
          <div className={styles.links}>
            <Link className={styles.link} href="/team">Meet the team <UiIcon name="arrow-right" /></Link>
            <Link className={styles.link} href="/careers">Explore careers <UiIcon name="arrow-right" /></Link>
          </div>
        </section>
        <section>
          <h2>Visit the studio</h2>
          <address>{studioLines.map(line => <span key={line}>{line}</span>)}</address>
          <div className={styles.links}>
            <a className={styles.link} href={studioMap} target="_blank" rel="noopener noreferrer">Google Maps <UiIcon name="arrow-right" /></a>
            <Link className={styles.link} href="/start">Start a project <UiIcon name="arrow-right" /></Link>
          </div>
        </section>
      </div>
    </main>
  );
}
