import { UiIcon } from "@/components/ui/icon";
import Link from "next/link";
import { GalaxyFooterArt } from "@/components/layout/cosmic-footer";
import { HoverText } from "@/components/motion/hover-text";

import { FooterContacts } from "./footer-contacts";

export function Footer({ galaxyFirst }: { galaxyFirst: boolean }) {
  return (
    <footer className="footer cosmic-footer" id={galaxyFirst ? "journey" : undefined} data-galaxy-first={galaxyFirst || undefined}>
      <div className="wrap footer-inner">
        {galaxyFirst && <GalaxyFooterArt showEyebrow={false} />}
        <div className="footer-row" id="footer-details">
          <Link className="footer-talk" href="/#contact" data-magnetic>
            <span className="circ" aria-hidden="true"><UiIcon name="arrow-right" /></span> <HoverText>Let&apos;s talk</HoverText>
          </Link>
          <FooterContacts />
        </div>

        {!galaxyFirst && <GalaxyFooterArt />}

        <div className="footer-base" data-liquid-skip>
          <span>© {new Date().getFullYear()} APAR Agency. All rights reserved.</span>
          <span>Digital Marketing · Branding · Strategy · AI Content</span>
        </div>
      </div>
    </footer>
  );
}
