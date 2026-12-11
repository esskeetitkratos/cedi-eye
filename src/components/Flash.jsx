import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/** Briefly flashes green or red when `value` goes up or down. */
export function Flash({ value, children, className }) {
  const ref = useRef(null);
  const prev = useRef(value);

  useEffect(() => {
    const el = ref.current;
    const before = prev.current;
    prev.current = value;
    if (!el || !Number.isFinite(before) || !Number.isFinite(value) || before === value) return;
    el.classList.remove('flash-up', 'flash-down');
    void el.offsetWidth; // restart the CSS animation
    el.classList.add(value > before ? 'flash-up' : 'flash-down');
  }, [value]);

  return (
    <span ref={ref} className={cn('-mx-1 rounded-md px-1', className)}>
      {children}
    </span>
  );
}
