"use client";

import { track } from "@vercel/analytics";

export const trackEvent = async (type: string, metadata?: any) => {
  if (process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER === 'appwrite') return;
  try {
    track(type, metadata || {});
  } catch (error) {
    console.error("Failed to track event", error);
  }
};
