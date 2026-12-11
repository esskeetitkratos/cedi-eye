import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function ErrorState({ title = 'Something went wrong', message, onRetry, className }) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center gap-3 rounded-2xl border border-loss/20 bg-loss/[0.04] px-6 py-8 text-center',
        className,
      )}
    >
      <span className="grid h-10 w-10 place-items-center rounded-full bg-loss/10 text-loss">
        <AlertTriangle className="h-5 w-5" />
      </span>
      <div>
        <p className="font-semibold">{title}</p>
        {message && <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{message}</p>}
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RotateCw /> Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, message, action, className }) {
  return (
    <div className={cn('flex flex-col items-center gap-3 px-6 py-10 text-center', className)}>
      {Icon && (
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gold/10 text-gold">
          <Icon className="h-6 w-6" />
        </span>
      )}
      <div>
        <p className="font-semibold">{title}</p>
        {message && <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{message}</p>}
      </div>
      {action}
    </div>
  );
}
