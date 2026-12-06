import { TIMZI_SITE_LOCK_CSS, type TimziLockTone } from "@/lib/timziSiteLockBranding";

export default function TimziSiteLockCredit({ tone = "paper", href = "https://timzi.xyz" }: { tone?: TimziLockTone; href?: string }) {
  return <>
    <style>{TIMZI_SITE_LOCK_CSS}</style>
    <a className="timzi-lock-credit" data-tone={tone} href={href} target="_blank" rel="noopener noreferrer" aria-label="Powered by Timzi Inc.">
      <span className="timzi-lock-credit__label" aria-hidden="true">Powered by</span>{" "}
      <span className="timzi-lock-credit__name" aria-hidden="true">
        <span className="timzi-lock-credit__mask"><span className="timzi-lock-credit__word">Timzi</span></span>{" "}
        <span className="timzi-lock-credit__mask"><span className="timzi-lock-credit__word">Inc.</span></span>
      </span>
    </a>
  </>;
}
