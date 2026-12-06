// Shared site-lock credit. Keep in sync with TIMZI INC's branding template.
export type TimziLockTone = "paper" | "ink";

export const TIMZI_SITE_LOCK_CSS = `
@font-face{font-family:TimziLockZen;src:url('/fonts/timzi-lock-zen.woff2') format('woff2');font-style:normal;font-weight:400;font-display:swap}
.timzi-lock-credit{display:inline-flex;align-items:center;justify-content:center;gap:12px;max-width:100%;padding:8px 2px;color:#fff;text-decoration:none;text-transform:none;letter-spacing:normal;line-height:1.3}
.timzi-lock-credit[data-tone="ink"]{color:#111}
.timzi-lock-credit:focus-visible{outline:1px solid currentColor;outline-offset:6px;border-radius:2px}
.timzi-lock-credit__label{font-family:Arial,sans-serif;font-size:9px;font-weight:400;letter-spacing:.12em;white-space:nowrap;opacity:.5}
.timzi-lock-credit__name{display:inline-flex;align-items:baseline;gap:.28em;font-family:TimziLockZen,'Zen Dots',sans-serif;font-size:clamp(16px,2.8vw,19px);font-style:normal;font-weight:400;letter-spacing:-.035em;line-height:1.35;text-transform:none;white-space:nowrap}
.timzi-lock-credit__mask{display:block;overflow:hidden;padding:0 .035em;margin:0 -.035em}
.timzi-lock-credit__word{display:block;animation:timzi-lock-reveal 2.8s cubic-bezier(.22,1,.36,1) infinite}
.timzi-lock-credit__mask:last-child .timzi-lock-credit__word{animation-delay:.12s;animation-fill-mode:both}
@keyframes timzi-lock-reveal{0%,23%{transform:translateY(115%)}35%,79%{transform:translateY(0)}91%,100%{transform:translateY(-115%)}}
@media(prefers-reduced-motion:reduce){.timzi-lock-credit__word{animation:none!important;transform:none!important}}
`;

export function timziSiteLockCreditHtml(tone: TimziLockTone = "paper") {
  return `<a class="timzi-lock-credit" data-tone="${tone === "ink" ? "ink" : "paper"}" href="https://timzi.xyz" target="_blank" rel="noopener noreferrer" aria-label="Powered by Timzi Inc."><span class="timzi-lock-credit__label" aria-hidden="true">Powered by</span> <span class="timzi-lock-credit__name" aria-hidden="true"><span class="timzi-lock-credit__mask"><span class="timzi-lock-credit__word">Timzi</span></span> <span class="timzi-lock-credit__mask"><span class="timzi-lock-credit__word">Inc.</span></span></span></a>`;
}
