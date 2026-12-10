import type { Metadata } from "next";

// Case pages under /work/[slug] override this metadata via generateMetadata.
export const metadata: Metadata = {
  title: "Featured Work - APAR AGENTIVE CREACY",
  description:
    "Explore selected APĀR projects in brand identity, art direction and campaigns, and read the case studies behind the work.",
};

export default function WorkLayout({ children }: { children: React.ReactNode }) {
  return children;
}
