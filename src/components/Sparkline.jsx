import { useId, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/** Lightweight SVG sparkline that draws itself in. */
export function Sparkline({ data, positive, width = 120, height = 36, delay = 0, className }) {
  const reduce = useReducedMotion();
  const gid = useId().replace(/:/g, '');

  const paths = useMemo(() => {
    const pts = (data ?? []).filter(Number.isFinite);
    if (pts.length < 2) return null;
    // Downsample to ~60 points; plenty for a 120px line.
    const step = Math.max(1, Math.floor(pts.length / 60));
    const s = pts.filter((_, i) => i % step === 0);
    if (s[s.length - 1] !== pts[pts.length - 1]) s.push(pts[pts.length - 1]);
    const min = Math.min(...s);
    const max = Math.max(...s);
    const range = max - min || 1;
    const pad = 2;
    const coords = s.map((v, i) => [
      (i / (s.length - 1)) * width,
      pad + (1 - (v - min) / range) * (height - pad * 2),
    ]);
    const line = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    return { line, area: `${line} L${width} ${height} L0 ${height} Z` };
  }, [data, width, height]);

  if (!paths) {
    return (
      <div style={{ width, height }} className="flex items-center justify-center text-xs text-muted-foreground">
        —
      </div>
    );
  }

  const color = positive ? '#22C55E' : '#EF4444';
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      aria-hidden
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.path
        d={paths.area}
        fill={`url(#${gid})`}
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: delay + 0.7 }}
      />
      <motion.path
        d={paths.line}
        fill="none"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.1, ease: 'easeInOut', delay }}
      />
    </svg>
  );
}
