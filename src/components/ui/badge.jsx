import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
  {
    variants: {
      variant: {
        default: 'bg-gold/15 text-gold',
        gain: 'bg-gain/10 text-gain',
        loss: 'bg-loss/10 text-loss',
        muted: 'bg-white/[0.06] text-muted-foreground',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export function Badge({ className, variant, ...props }) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
