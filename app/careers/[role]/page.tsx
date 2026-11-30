import { UiIcon } from "@/components/ui/icon";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import roles from "@/lib/careers.json";
import { ApplicationForm } from "@/components/careers/application-form";
import styles from "../careers.module.css";

type Props = { params: Promise<{ role: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return roles.map(({ slug }) => ({ role: slug })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { role } = await params;
  const listing = roles.find(item => item.slug === role);
  return listing ? { title: `${listing.title} - APAR Careers`, description: listing.intro } : {};
}

export default async function RolePage({ params }: Props) {
  const { role } = await params;
  const listing = roles.find(item => item.slug === role);
  if (!listing) notFound();
  const endpoint = process.env.APAR_DEPLOY_TARGET === "cpanel" || process.env.NODE_ENV === "development"
    ? "/api/careers" : "https://apar.agency/api/careers";
  return <main className={styles.page} data-liquid-skip>
    <div className={styles.shell}>
      <Link className={styles.back} href="/careers"><UiIcon name="arrow-left" /> All roles</Link>
      <header className={styles.roleHeader}>
        <p className={styles.kicker}>{listing.discipline} · Mumbai studio</p>
        <h1>{listing.title}</h1><p>{listing.intro}</p>
      </header>
      <div className={styles.columns}>
        <div className={styles.brief}>
          {listing.work.length > 0 && <section><h2>What you’ll do</h2>
            <ul>{listing.work.map(line => <li key={line}>{line}</li>)}</ul></section>}
          <section><h2>What to share</h2><p>{listing.sample}</p></section>
          {listing.project && <Link href={`/work/${listing.project}`}>Explore our work for {listing.client} <UiIcon name="arrow-right" /></Link>}
        </div>
        <ApplicationForm key={role} role={role} endpoint={endpoint} preview={process.env.NODE_ENV === "development"} />
      </div>
    </div>
  </main>;
}
