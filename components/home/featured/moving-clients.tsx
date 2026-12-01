import Link from "next/link";
import { FEATURED_CLIENTS } from "@/lib/cases";
import { ClientLogoMotion } from "./client-logo-motion";
import { SectionScrollEdge } from "../section-scroll-edge";

export function MovingClients() {
  const clients = FEATURED_CLIENTS.filter(client => client.slug !== "manish-jewellers");
  const rows = [clients.slice(0, 4), clients.slice(4, 8), clients.slice(8, 12)];
  return <section id="clients" className="flow-clients flow-section" aria-labelledby="flow-clients-title" data-no-pixel-trail>
    <SectionScrollEdge position="top" />
    <div className="wrap flow-client-heading">
      <h2 id="flow-clients-title">Recommended by the best.</h2>
    </div>
    <ClientLogoMotion>{rows.map((row, i) => <div className="flow-logo-window" key={i}><div className={`flow-logo-track row-${i}`}>
      {[0, 1, 2].map(copy => <div className="flow-logo-group" key={copy} aria-hidden={copy ? true : undefined}>{row.map(client => <Link href={client.href} tabIndex={copy ? -1 : undefined} aria-label={client.name} key={client.slug}>
        <span className="flow-logo-mark" aria-hidden="true" style={{
          maskImage: `url("${client.logo}")`,
          WebkitMaskImage: `url("${client.logo}")`,
        }} />
      </Link>)}</div>)}
    </div></div>)}</ClientLogoMotion>
    <SectionScrollEdge position="bottom" />
  </section>;
}
