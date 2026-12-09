"use client";

import { useEffect, useState } from "react";

export function useIsMobile(bp = 810) {
  const [mob, setMob] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${bp}px)`);
    const apply = () => setMob(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [bp]);
  return mob;
}
