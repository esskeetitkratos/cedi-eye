import { cn } from '@/lib/utils';

export function Skeleton({ className, ...props }) {
  return <div aria-hidden className={cn('skeleton rounded-md', className)} {...props} />;
}
