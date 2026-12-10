import { studioAddress, studioLines, studioMap } from "@/lib/studio-location";
import Link from "next/link";
import { HoverText } from "@/components/motion/hover-text";

/* Outline social marks from the 21st.dev Tabler collection.
 * MIT License, Copyright (c) 2020-2026 Paweł Kuna.
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
const InstagramIcon = (
  <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" focusable="false"
    fill="none" stroke="url(#apar-ig)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <linearGradient id="apar-ig" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#FEDA75" />
        <stop offset="28%" stopColor="#FA7E1E" />
        <stop offset="55%" stopColor="#D62976" />
        <stop offset="78%" stopColor="#962FBF" />
        <stop offset="100%" stopColor="#4F5BD5" />
      </linearGradient>
    </defs>
    <path d="M3 7a4 4 0 0 1 4 -4h10a4 4 0 0 1 4 4v10a4 4 0 0 1 -4 4h-10a4 4 0 0 1 -4 -4l0 -10" />
    <path d="M8.5 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 0 0 -7 0" />
    <path d="M17 7v.01" />
  </svg>
);
const LinkedInIcon = (
  <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" focusable="false"
    fill="none" stroke="#0A66C2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 11v5" />
    <path d="M8 8v.01" />
    <path d="M12 16v-5" />
    <path d="M16 16v-3a2 2 0 1 0 -4 0" />
    <path d="M3 7a4 4 0 0 1 4 -4h10a4 4 0 0 1 4 4v10a4 4 0 0 1 -4 4h-10a4 4 0 0 1 -4 -4l0 -10" />
  </svg>
);
const BehanceIcon = (
  <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" focusable="false"
    fill="none" stroke="#1769FF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 18v-12h4.5a3 3 0 0 1 0 6a3 3 0 0 1 0 6h-4.5" />
    <path d="M3 12l4.5 0" />
    <path d="M14 13h7a3.5 3.5 0 0 0 -7 0v2a3.5 3.5 0 0 0 6.64 1" />
    <path d="M16 6l3 0" />
  </svg>
);

const SOCIAL = [
  { href: "https://instagram.com", label: "Instagram", icon: InstagramIcon },
  { href: "https://linkedin.com", label: "LinkedIn", icon: LinkedInIcon },
  { href: "https://behance.net", label: "Behance", icon: BehanceIcon },
];

export function FooterContacts({ icons = true }: { icons?: boolean }) {
  return (
    <dl className="footer-cols">
      <div className="fcol">
        <dt className="fcol-h">Contact</dt>
        <dd className="fcol-details">
          <a href="mailto:info@apar.agency"><HoverText>info@apar.agency</HoverText></a>
          <a href="tel:+919769530750"><HoverText>+91 97695 30750</HoverText></a>
        </dd>
      </div>
      <div className="fcol">
        <dt className="fcol-h">Studio</dt>
        <dd className="fcol-details">
          <a className="studio-map" href={studioMap} target="_blank" rel="noopener noreferrer"
            aria-label={`${studioAddress}. Open in Google Maps (new tab)`} title="Open in Google Maps" data-liquid-skip>
            <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" focusable="false"
              fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
              <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
              <circle cx="12" cy="10" r="2.75" />
            </svg>
            <span>{studioLines.map((line) => <span key={line}>{line} </span>)}</span>
          </a>
          <Link href="/careers">Careers</Link>
        </dd>
      </div>
      <div className="fcol">
        <dt className="fcol-h">Social</dt>
        <dd className="fcol-details">
          {SOCIAL.map((s) => (
            <a key={s.label} className="fsocial" href={s.href} target="_blank" rel="noopener">
              {icons && <span className="fsocial-ic">{s.icon}</span>}
              <HoverText>{s.label}</HoverText>
            </a>
          ))}
        </dd>
      </div>
    </dl>
  );
}
