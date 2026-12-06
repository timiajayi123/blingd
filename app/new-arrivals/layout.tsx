import type { Metadata } from "next";
import { withSocialPreview } from "@/lib/socialMetadata";

export const metadata: Metadata = withSocialPreview({
  title: "New Arrivals",
  description:
    "Explore the newest BLING’D sunglasses, frames and accessories released in the last 30 days.",
  alternates: { canonical: "/new-arrivals" },
  openGraph: { url: "/new-arrivals" },
});

export default function NewArrivalsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
