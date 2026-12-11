import Link from "next/link";
import type { ReactNode } from "react";
import "./support-page.css";

const pages = [
  ["/contact", "Contact us"],
  ["/track-order", "Track order"],
  ["/delivery-policy", "Shipping rules"],
  ["/refund-policy", "Returns & exchanges"],
  ["/terms", "Terms"],
  ["/privacy", "Privacy"],
];

export default function SupportPage({ title, description, active, children }: {
  title: string; description: string; active: string; children: ReactNode;
}) {
  return (
    <main className="blingd-support">
      <div className="support-shell">
        <Link href="/store" className="support-back">← Back to shop</Link>
        <header className="support-heading">
          <p className="support-eyebrow">BLING’D / Customer care</p>
          <h1>{title}</h1>
          <p>{description}</p>
        </header>
        <div className="support-layout">
          <nav aria-label="Customer care" className="support-nav">
            {pages.map(([href, label]) => (
              <Link key={href} href={href} aria-current={active === href ? "page" : undefined}>
                {label}<span aria-hidden="true">↗</span>
              </Link>
            ))}
            <a href="https://wa.me/2347071295533" className="support-whatsapp">Need a hand? WhatsApp us ↗</a>
          </nav>
          <div className="support-body">{children}</div>
        </div>
      </div>
    </main>
  );
}
