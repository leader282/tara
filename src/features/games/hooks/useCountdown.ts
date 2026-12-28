import { useEffect, useState } from "react";

/** Whole seconds left until `deadlineMs`, ticking every quarter second; null without a deadline. */
export function useCountdown(deadlineMs: number | null): number | null {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (deadlineMs === null) {
      return;
    }
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [deadlineMs]);

  if (deadlineMs === null) {
    return null;
  }
  return Math.max(0, Math.ceil((deadlineMs - now) / 1000));
}
