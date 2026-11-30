import { UiIcon } from "@/components/ui/icon";
import type { Metadata } from "next";
import Link from "next/link";
import roles from "@/lib/careers.json";
import styles from "./careers.module.css";

export const metadata: Metadata = {
  title: "Careers - APAR Agency",
  description: "Explore creative, production and marketing roles at APĀR in Mumbai.",
};

export default function CareersPage() {
  return <main className={styles.page} data-liquid-skip>
    <div className={styles.shell}>
      <header className={styles.intro}>
        <p className={styles.kicker}>Careers</p>
        <h1>Join the studio<span>.</span></h1>
        <p>We’re a creative and marketing agency in Mumbai. Explore the roles behind our brand identities, shoots and campaigns.</p>
      </header>
      <section aria-labelledby="open-roles">
        <h2 className={styles.sectionTitle} id="open-roles">Open roles</h2>
        <ul className={styles.list}>{roles.filter(role => role.slug !== "open-application").map(role =>
          <li key={role.slug}><Link href={`/careers/${role.slug}`} className={styles.row}>
            <strong>{role.title}</strong><span>{role.discipline}</span><span aria-hidden="true"><UiIcon name="arrow-right" /></span>
          </Link></li>
        )}</ul>
      </section>
      <section className={styles.invitation}>
        <h2>Something else in mind?</h2>
        <p>Send a project you’re proud of and tell us what you did on it.</p>
        <Link href="/careers/open-application">Introduce yourself <span aria-hidden="true"><UiIcon name="arrow-right" /></span></Link>
      </section>
    </div>
  </main>;
}
