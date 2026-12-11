import * as React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

const Tabs = TabsPrimitive.Root;

const TabsList = React.forwardRef(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      'inline-flex items-center gap-1 rounded-xl border border-white/[0.06] bg-white/[0.03] p-1',
      className,
    )}
    {...props}
  />
));
TabsList.displayName = 'TabsList';

/**
 * Trigger with a sliding gold pill. Pass `active` (current value === this value)
 * and a shared `layoutId` per tab group.
 */
const TabsTrigger = React.forwardRef(({ className, children, active, layoutId, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      'relative inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 data-[state=active]:text-ink [&_svg]:size-4',
      className,
    )}
    {...props}
  >
    {active && (
      <motion.span
        layoutId={layoutId}
        className="absolute inset-0 rounded-lg bg-gold shadow-[0_6px_18px_-8px_rgba(216,162,74,0.8)]"
        transition={{ type: 'spring', stiffness: 500, damping: 38 }}
      />
    )}
    <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
  </TabsPrimitive.Trigger>
));
TabsTrigger.displayName = 'TabsTrigger';

const TabsContent = React.forwardRef(({ className, ...props }, ref) => (
  <TabsPrimitive.Content ref={ref} className={cn('focus-visible:outline-none', className)} {...props} />
));
TabsContent.displayName = 'TabsContent';

export { Tabs, TabsList, TabsTrigger, TabsContent };
