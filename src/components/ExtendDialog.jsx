import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/api/client';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { formatINR } from '@/lib/format';

const QUICK_DAYS = [7, 30, 90, 365];

/** Extend/upgrade a subscription — manual grant for offline payment or goodwill. */
const ExtendDialog = ({ org, onClose, onDone }) => {
  const [days, setDays] = useState('30');
  const [planId, setPlanId] = useState(org.plan_id ? String(org.plan_id) : '');
  const [reason, setReason] = useState('');
  const [plans, setPlans] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/billing/plans').then((d) => setPlans(d.plans)).catch(() => {});
  }, []);

  const submit = async () => {
    const n = parseInt(days, 10);
    if (!Number.isInteger(n) || n <= 0) { toast.error('Enter a valid number of days'); return; }
    if (reason.trim().length < 5) { toast.error('Add a short reason for this manual grant'); return; }
    setBusy(true);
    try {
      const body = { days: n, reason: reason.trim() };
      if (planId) body.plan_id = parseInt(planId, 10);
      const data = await api.post(`/owner/organizations/${org.id}/extend`, body);
      toast.success(data.message);
      onDone();
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Extend subscription</DialogTitle>
          <DialogDescription>
            Grant validity to <span className="font-medium text-foreground">{org.name}</span> — for offline payments or goodwill. Days are added after the current expiry.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Days to add</Label>
            <Input type="number" min="1" value={days} onChange={(e) => setDays(e.target.value)} autoFocus />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_DAYS.map((d) => (
                <button
                  key={d} type="button" onClick={() => setDays(String(d))}
                  className="rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:border-primary hover:text-primary"
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Plan (optional — leave to keep current plan)</Label>
            <Select value={planId} onValueChange={setPlanId}>
              <SelectTrigger><SelectValue placeholder="Keep current plan" /></SelectTrigger>
              <SelectContent>
                {plans.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.name} — {formatINR(p.price_inr)}/mo · {p.site_limit} site{p.site_limit === 1 ? '' : 's'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="extension-reason">Reason for manual grant</Label>
            <Input
              id="extension-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Offline payment received"
              disabled={busy}
            />
            <p className="text-xs text-muted-foreground">This is recorded in the owner audit trail.</p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>{busy ? 'Extending…' : `Add ${days || 0} days`}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ExtendDialog;
