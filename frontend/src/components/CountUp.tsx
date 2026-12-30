import { animate, useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";
import { num } from "../lib/format";

/** Counts up to the value once; shows it at once when motion is reduced. */
export function CountUp({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const still = useReducedMotion();
  useEffect(() => {
    const write = (v: number) => {
      shown.current = v;
      if (ref.current) ref.current.textContent = num(v, decimals);
    };
    if (still || !Number.isFinite(value)) return write(value);
    const run = animate(shown.current, value, { duration: 0.5, ease: "easeOut", onUpdate: write });
    return () => run.stop();
  }, [value, decimals, still]);
  return <span ref={ref}>{num(value, decimals)}</span>;
}
