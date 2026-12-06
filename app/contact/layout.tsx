import type { Metadata } from "next";
import { withSocialPreview } from "@/lib/socialMetadata";

export const metadata: Metadata = withSocialPreview({
  title: "Contact",
  description:
    "Contact BLING’D support on WhatsApp for help with orders, delivery updates, and product questions.",
  alternates: { canonical: "/contact" },
  openGraph: { url: "/contact" },
});

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
