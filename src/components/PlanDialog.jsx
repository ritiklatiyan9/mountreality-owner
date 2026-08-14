import { useState } from 'react';
import { toast } from 'sonner';
import { Plus, X } from 'lucide-react';
import { api } from '@/api/client';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** Create/edit a plan — pass `plan={null}` to create a new one. */
const PlanDialog = ({ plan, onClose, onDone }) => {
  const [name, setName] = useState(plan?.name || '');
  const [priceInr, setPriceInr] = useState(plan ? String(plan.price_inr) : '');
  const [siteLimit, setSiteLimit] = useState(plan ? String(plan.site_limit) : '');
  const [maxUsers, setMaxUsers] = useState(plan?.max_users != null ? String(plan.max_users) : '');
  const [features, setFeatures] = useState(plan?.features?.length ? plan.features : ['']);
  const [busy, setBusy] = useState(false);

  const setFeature = (i, value) => setFeatures((f) => f.map((x, idx) => (idx === i ? value : x)));
  const addFeature = () => setFeatures((f) => [...f, '']);
  const removeFeature = (i) => setFeatures((f) => f.filter((_, idx) => idx !== i));

  const submit = async () => {
    if (!name.trim()) { toast.error('Plan name is required'); return; }
    if (!Number.isFinite(Number(priceInr)) || !Number.isFinite(Number(siteLimit))) {
      toast.error('Price and site limit must be numbers');
      return;
    }
    setBusy(true);
    const body = {
      name: name.trim(),
      price_inr: parseInt(priceInr, 10),
      site_limit: parseInt(siteLimit, 10),
      max_users: maxUsers.trim() === '' ? null : parseInt(maxUsers, 10),
      features: features.map((f) => f.trim()).filter(Boolean),
    };
    try {
      const data = plan?.id
        ? await api.patch(`/owner/plans/${plan.id}`, body)
        : await api.post('/owner/plans', body);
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
          <DialogTitle>{plan ? 'Edit plan' : 'New plan'}</DialogTitle>
          <DialogDescription>
            {plan
              ? 'Changes apply immediately to the pricing and subscription pages.'
              : "Shows up on the pricing page as soon as it's created."}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
          <div className="space-y-2">
            <Label htmlFor="plan-name">Name</Label>
            <Input id="plan-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Professional" disabled={busy} autoFocus />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="plan-price">Price (₹/month)</Label>
              <Input id="plan-price" type="number" min="0" value={priceInr} onChange={(e) => setPriceInr(e.target.value)} disabled={busy} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="plan-sites">Site limit</Label>
              <Input id="plan-sites" type="number" min="1" value={siteLimit} onChange={(e) => setSiteLimit(e.target.value)} disabled={busy} />
              <p className="text-xs text-muted-foreground">999999 = unlimited</p>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="plan-users">Max users</Label>
            <Input id="plan-users" type="number" min="1" value={maxUsers} onChange={(e) => setMaxUsers(e.target.value)} placeholder="Leave blank for unlimited" disabled={busy} />
          </div>
          <div className="space-y-2">
            <Label>Features</Label>
            <div className="space-y-2">
              {features.map((f, i) => (
                <div key={i} className="flex gap-2">
                  <Input value={f} onChange={(e) => setFeature(i, e.target.value)} placeholder="e.g. Dashboard & reports" disabled={busy} />
                  <Button
                    type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0"
                    onClick={() => removeFeature(i)} disabled={busy || features.length === 1}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={addFeature} disabled={busy}>
              <Plus className="h-3.5 w-3.5" /> Add feature
            </Button>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>{busy ? 'Saving…' : plan ? 'Save changes' : 'Create plan'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PlanDialog;
