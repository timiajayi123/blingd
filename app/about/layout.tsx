import type { Metadata } from "next";
import { withSocialPreview } from "@/lib/socialMetadata";

export const metadata: Metadata = withSocialPreview({
  title: "About",
  description:
    "Meet BLING’D, a Nigerian eyewear and accessories brand founded by @stargyaltee.",
  alternates: { canonical: "/about" },
  openGraph: { url: "/about" },
});

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
