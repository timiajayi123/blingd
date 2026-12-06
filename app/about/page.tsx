import type { Metadata } from "next";
import { withSocialPreview } from "@/lib/socialMetadata";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SITE_URL } from "@/lib/siteConfig";

const description = "BLING’D is a Nigerian eyewear and accessories brand founded by @stargyaltee. Discover sunglasses, frames and BLING’D Lipshots at blingd.ng.";

export const metadata: Metadata = withSocialPreview({
  title: "About BLING’D | Nigerian Eyewear & Accessories",
  description,
  alternates: { canonical: "/about" },
  openGraph: { title: "About BLING’D", description, url: "/about", type: "website" },
  twitter: { card: "summary_large_image", title: "About BLING’D", description },
});

export default function AboutUs() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    "@id": `${SITE_URL}/about#page`,
    url: `${SITE_URL}/about`,
    name: "About BLING’D",
    description,
    about: { "@id": `${SITE_URL}/#organization` },
  };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-white selection:text-black">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <section className="mx-auto max-w-5xl px-6 pb-20 pt-24 text-center sm:pb-28 sm:pt-32">
        <p className="text-xs uppercase tracking-[0.3em] text-white/60">Eyewear · Accessories · Beauty</p>
        <h1 className="mt-6 text-5xl font-black uppercase tracking-tight text-white sm:text-8xl">About BLING’D</h1>
        <p className="mx-auto mt-8 max-w-2xl text-lg leading-8 text-white/80">BLING’D is a Nigerian eyewear and accessories brand founded by @stargyaltee. From statement sunglasses and everyday frames to BLING’D Lipshots, our pieces bring personality to your look.</p>
      </section>

      <section className="border-y border-white/15 px-6 py-16 sm:py-24">
        <div className="mx-auto grid max-w-5xl gap-12 md:grid-cols-2 md:gap-20">
          <div>
            <h2 className="text-2xl font-bold text-white">Eyewear with personality</h2>
            <p className="mt-5 leading-8 text-white/75">Explore sunglasses and frames, including Noir shades and studded Matrix styles. Discover colours and silhouettes that make your everyday styling feel like you.</p>
            <Link href="/store" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white underline underline-offset-4">Shop the current collection <ArrowRight size={16} /></Link>
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">Accessories & BLING’D Lipshots</h2>
            <p className="mt-5 leading-8 text-white/75">Complete your look with our accessories and lip products. BLING’D Lipshots shades include Diamonte, Cherry Pop, Latte, Dollface and Rosé. Follow our official channels for product drops and current availability.</p>
          </div>
        </div>
      </section>

      <section className="bg-white px-6 py-16 text-black sm:py-24">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-3xl font-bold text-black">Find your next BLING’D piece</h2>
          <p className="mt-6 leading-8 text-black">Browse available products and place your order through our official store at blingd.ng. For styling posts, new releases and product enquiries, find us on Instagram at @blingd_ng and TikTok at @blingd.ng.</p>
          <p className="mt-4 leading-8 text-black">For delivery questions, including Abuja or interstate dispatch, contact us to confirm the current options for your location before ordering.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/store" className="inline-flex items-center gap-2 rounded-full bg-black px-6 py-3 text-sm font-semibold text-white">Shop BLING’D <ArrowRight size={16} /></Link>
            <Link href="/contact" className="rounded-full border border-black px-6 py-3 text-sm font-semibold text-black">Contact us</Link>
          </div>
        </div>
      </section>

      <section className="px-6 py-16 text-center">
        <h2 className="text-2xl font-bold text-white">Follow BLING’D</h2>
        <div className="mt-6 flex flex-wrap justify-center gap-8 text-sm text-white/80">
          <a href="https://www.instagram.com/blingd_ng/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Instagram · @blingd_ng</a>
          <a href="https://www.tiktok.com/@blingd.ng" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">TikTok · @blingd.ng</a>
        </div>
      </section>
    </div>
  );
}
