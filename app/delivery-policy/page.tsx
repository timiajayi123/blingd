import SupportPage from "@/components/SupportPage";
import Link from 'next/link';
import type { Metadata } from "next";
import { withSocialPreview } from "@/lib/socialMetadata";

export const metadata: Metadata = withSocialPreview({
  title: "Shipping Rules",
  description: "BLING’D delivery coverage, charges, timelines, and missed-delivery rules.",
  alternates: { canonical: "/delivery-policy" },
  openGraph: { url: "/delivery-policy" },
});

export default function DeliveryPolicy() {
  return (
    <SupportPage active="/delivery-policy" title="Shipping rules" description="Delivery details, timelines and everything to know before your order arrives.">
        <div className="support-policy">
          <section><h2 className="mb-3 text-xl font-black uppercase tracking-tight text-black">1. Where we deliver</h2><p>Online checkout currently supports delivery within Nigeria. Available states, areas, and their current charges are shown during checkout.</p></section>
          <section><h2 className="mb-3 text-xl font-black uppercase tracking-tight text-black">2. Delivery charges</h2><p>Select your state at checkout, then choose Island or Mainland if you are in Lagos. The delivery charge is:</p><ul className="my-4 list-disc space-y-2 pl-5 text-black"><li><strong>Lagos Island:</strong> ₦5,500.</li><li><strong>Lagos Mainland:</strong> ₦7,500.</li><li><strong>Other Nigerian states, including FCT:</strong> ₦10,000.</li></ul><p>The amount shown in your order summary covers one delivery attempt.</p></section>
          <section><h2 className="mb-3 text-xl font-black uppercase tracking-tight text-black">3. Processing and estimated arrival</h2><p>Orders begin processing after payment is confirmed. Our estimated delivery timelines after payment confirmation are:</p><ul className="my-4 list-disc space-y-2 pl-5 text-black"><li><strong>Lagos:</strong> 1–3 days.</li><li><strong>Interstate delivery within Nigeria:</strong> 3–5 working days. Working days exclude weekends and public holidays.</li></ul><p>These delivery periods are estimates, not guarantees. Order volume, weather, traffic, security conditions, and third-party logistics may affect timing. Contact us on WhatsApp at 07071295533 for delivery updates.</p></section>
          <section className="rounded-2xl border-2 border-black bg-zinc-50 p-6"><h2 className="mb-3 text-xl font-black uppercase tracking-tight text-black">4. Missed delivery</h2><p className="font-black uppercase text-black">You must be available and reachable on the agreed delivery date. If you miss the delivery attempt, an additional ₦2,500 redelivery fee applies before your order can be sent again.</p></section>
          <section><h2 className="mb-3 text-xl font-black uppercase tracking-tight text-black">5. Address and contact details</h2><p>Enter a complete delivery address, a useful landmark where applicable, and a working phone number. You are responsible for extra costs or failed delivery caused by incorrect, incomplete, or outdated details.</p></section>
          <section><h2 className="mb-3 text-xl font-black uppercase tracking-tight text-black">6. Receiving your order</h2><p>Someone should be available at the supplied address to receive the package. Delivery may be handed to the customer or another person available at that address unless you give us different instructions before dispatch.</p></section>
          <section><h2 className="mb-3 text-xl font-black uppercase tracking-tight text-black">7. Item and colour selection</h2><p className="font-bold uppercase text-black">Confirm your item and colour before placing your order. Choosing the wrong item or colour does not qualify for a free swap; a replacement requires a new order and payment.</p></section>
          <section><h2 className="mb-3 text-xl font-black uppercase tracking-tight text-black">8. Delays outside our control</h2><p>We will make reasonable efforts to keep you informed, but BLING’D is not responsible for delays caused by events outside our reasonable control. We may contact you to arrange an alternative where necessary.</p></section>
          <section className="rounded-2xl bg-zinc-100 p-6"><h2 className="mb-2 text-xl font-black uppercase tracking-tight text-black">Questions about delivery?</h2><p>Contact <a href="https://wa.me/2347071295533" className="font-bold text-black underline underline-offset-4">07071295533 on WhatsApp</a> before placing your order, or review our <Link href="/terms" className="font-bold text-black underline underline-offset-4">Terms of Service</Link>.</p></section>
          <p className="border-t border-zinc-200 pt-6 text-xs font-bold uppercase tracking-widest text-zinc-400">Effective: 11 December 2026</p>
        </div>
      </SupportPage>
  );
}
