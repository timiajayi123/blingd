import type { Metadata } from "next";
import { withSocialPreview } from "@/lib/socialMetadata";

export const metadata: Metadata = withSocialPreview({
  title: "Coming Soon",
  description: "Preview upcoming BLING’D eyewear, accessories and future collections.",
  alternates: { canonical: "/coming-soon" },
  openGraph: { url: "/coming-soon" },
});

export default function ComingSoonLayout({ children }: { children: React.ReactNode }) {
  return children;
}
