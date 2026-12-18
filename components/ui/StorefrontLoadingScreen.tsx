"use client";

import { useCallback, useEffect, useState } from "react";
import VisorLoader from "@/components/ui/VisorLoader";

export default function StorefrontLoadingScreen({ loading }: { loading: boolean }) {
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    if (loading) setFinishing(true);
  }, [loading]);

  const complete = useCallback(() => setFinishing(false), []);

  if (!loading && !finishing) return null;

  return <VisorLoader ready={!loading} onComplete={complete} />;
}
