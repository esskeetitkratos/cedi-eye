import { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import { formatGHS } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * Counts from the previous value (0 on first load) to `value` with easing.
 * Writes straight to the DOM so 50 counters don't cause 50 re-renders per frame.
 */
export function CountUp({ value, format = formatGHS, duration = 1.2, className }) {
  const ref = useRef(null);
  const prev = useRef(null);
  const reduce = useReducedMotion();
  const formatRef = useRef(format);
  formatRef.current = format;
  const [initial] = useState(() => format(reduce || !Number.isFinite(value) ? value : 0));

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fmt = formatRef.current;
    if (!Number.isFinite(value)) {
      el.textContent = fmt(value);
      prev.current = null;
      return undefined;
    }
    const from = prev.current ?? 0;
    prev.current = value;
    if (reduce || from === value) {
      el.textContent = fmt(value);
      return undefined;
    }
    const controls = animate(from, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        el.textContent = fmt(v);
      },
    });
    return () => controls.stop();
  }, [value, reduce, duration]);

  return (
    <span ref={ref} className={cn('tabular-nums', className)}>
      {initial}
    </span>
  );
}
