import { Check, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatINR } from '@/lib/format';

/** Selectable plan cards — used by the manual registration form. */
export const PlanPicker = ({ plans, value, onChange }) => (
  <div className="grid gap-3 sm:grid-cols-3">
    {plans.map((plan) => {
      const selected = value === plan.id;
      return (
        <button
          key={plan.id}
          type="button"
          onClick={() => onChange(plan.id)}
          className={cn(
            'relative flex flex-col gap-2 rounded-xl border-2 p-4 text-left transition-all',
            selected ? 'border-primary bg-accent shadow-sm' : 'border-border hover:border-primary/40'
          )}
        >
          {selected && (
            <div className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Check className="h-3 w-3" />
            </div>
          )}
          <p className="text-sm font-semibold">{plan.name}</p>
          <p className="text-xl font-bold tracking-tight">
            {formatINR(plan.price_inr)}<span className="text-xs font-normal text-muted-foreground">/mo</span>
          </p>
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3" /> {plan.site_limit} site{plan.site_limit === 1 ? '' : 's'}
          </p>
        </button>
      );
    })}
  </div>
);

export default PlanPicker;
