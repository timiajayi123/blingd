import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Refund & Exchange Policy",
  description: "BLING’D refund and exchange policy. Report damaged or incorrect products within 48 hours of receipt through our official WhatsApp number, 07071295533.",
  alternates: { canonical: "/refund-policy" },
};

export default function RefundPolicy() {
  return (
    <main className="min-h-screen bg-zinc-50 px-6 py-16 text-black">
      <article className="mx-auto max-w-3xl rounded-2xl border border-zinc-200 bg-white p-6 sm:p-10">
        <h1 className="text-3xl font-bold text-black">BLING’D Refund & Exchange Policy</h1>
        <div className="mt-8 space-y-8 text-sm leading-7 text-black">
          <p>At Bling’d, every order is carefully prepared and inspected before dispatch. We encourage all customers to review their purchases carefully before placing an order.</p>
          <section><h2 className="text-xl font-bold text-black">All sales are final</h2><p className="mt-3">Please note that we do not offer refunds or exchanges once an order has been completed, except in the following circumstances:</p><ul className="mt-3 list-disc space-y-2 pl-5"><li><strong>Damaged products:</strong> If your order arrives damaged.</li><li><strong>Incorrect products:</strong> If you receive a product different from the one you ordered.</li></ul></section>
          <section><h2 className="text-xl font-bold text-black">Reporting an issue</h2><p className="mt-3">To be eligible for a refund or exchange, any issue must be reported within <strong>48 hours of receiving your order.</strong></p><p className="mt-3">All complaints must be communicated exclusively through our official WhatsApp number: <a href="https://wa.me/2347071295533" className="font-bold underline underline-offset-4">07071295533</a>.</p><p className="mt-3">Please include your order details and clear pictures or videos showing the issue to support your claim.</p></section>
          <section><h2 className="text-xl font-bold text-black">Important terms & conditions</h2><ul className="mt-3 list-disc space-y-3 pl-5"><li>Complaints reported after the 48-hour notification window will not be considered eligible for a refund or exchange.</li><li>Failure to report a damaged or incorrect product within the stipulated timeframe will result in the order being considered accepted.</li><li>Refunds or exchanges will only be considered after the reported issue has been reviewed and verified by our team.</li><li>Change of mind, incorrect choice of colour, size or personal preference does not qualify for a refund or exchange.</li></ul></section>
          <p>We appreciate your understanding and cooperation.</p>
          <p className="border-t border-zinc-200 pt-5">Read our <Link href="/terms" className="underline underline-offset-4">Terms & Conditions</Link> and <Link href="/delivery-policy" className="underline underline-offset-4">Delivery Policy</Link>.</p>
          <p className="text-xs">Effective: 11 December 2026</p>
        </div>
      </article>
    </main>
  );
}
