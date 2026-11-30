"use client";

import { useState } from "react";

export default function AdminDataDiagnostics() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  return (
    <div className="space-y-3">
      <button type="button" disabled={busy} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs text-black disabled:opacity-50" onClick={async () => {
        setBusy(true);
        try {
          const response = await fetch("/api/admin/diagnostics", { cache: "no-store" });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || "Diagnostic request failed");
          const details = data.failure ? Object.entries(data.failure).filter(([, value]) => value !== undefined).map(([name, value]) => `${name}: ${value}`).join(" · ") : "";
          setResult(`${data.message}${details ? ` (${details})` : ""}`);
        } catch (error) {
          setResult(error instanceof Error ? error.message : "Could not run diagnostics");
        } finally { setBusy(false); }
      }}>{busy ? "Checking configuration…" : "Check configuration"}</button>
      {result && <p role="status" className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm leading-6 text-black">{result}</p>}
    </div>
  );
}
