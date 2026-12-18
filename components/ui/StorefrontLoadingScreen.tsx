"use client";

import { motion, useReducedMotion } from "framer-motion";

export default function StorefrontLoadingScreen() {
  const reducedMotion = useReducedMotion();

  return (
    <div
      role="status"
      aria-label="Loading product"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-white/35 backdrop-blur-md"
    >
      <motion.img
        src="/blingd-logo.png"
        alt=""
        initial={false}
        animate={reducedMotion ? {} : { scale: [0.97, 1, 0.97] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        className="h-32 w-24 rounded-lg object-contain [filter:invert(1)] md:h-44 md:w-32"
      />
    </div>
  );
}
