import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export const StatCard = ({ icon: Icon, label, value, hint, tone = 'primary' }) => (
  <Card className="border-border/60">
    <CardContent className="flex items-center gap-4 p-4 sm:p-5">
      <div
        className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
          tone === 'primary' && 'bg-primary/10 text-primary',
          tone === 'success' && 'bg-success/10 text-success',
          tone === 'warning' && 'bg-warning/10 text-warning',
          tone === 'danger' && 'bg-destructive/10 text-destructive'
        )}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold tracking-tight">{value}</p>
        <p className="truncate text-xs text-muted-foreground">{label}{hint ? ` · ${hint}` : ''}</p>
      </div>
    </CardContent>
  </Card>
);

export default StatCard;
