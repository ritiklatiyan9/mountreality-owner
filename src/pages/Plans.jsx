import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Layers, Plus, Loader2, ChevronDown, ChevronRight, Lock, AlertTriangle,
  CheckCircle2, Archive, GitBranch, Users,
} from 'lucide-react';
import { api } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { StatCard } from '@/components/StatCard';
import { formatINR, formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

const AVAILABILITY_META = {
  public:  { label: 'Live',    pill: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  draft:   { label: 'Draft',   pill: 'border-indigo-200 bg-indigo-50 text-indigo-700' },
  hidden:  { label: 'Hidden',  pill: 'border-slate-200 bg-slate-50 text-slate-600' },
  retired: { label: 'Retired', pill: 'border-red-200 bg-red-50 text-red-700' },
};

const Pill = ({ availability }) => {
  const m = AVAILABILITY_META[availability] || AVAILABILITY_META.hidden;
  return <Badge variant="outline" className={cn('text-[11px] font-medium', m.pill)}>{m.label}</Badge>;
};

const Plans = () => {
  const { can } = useAuth();
  const [families, setFamilies] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null);
  const [dialog, setDialog] = useState(null);   // { mode, plan }
  const [impact, setImpact] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  const canPublish = can('plan.publish');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/owner/plans');
      setFamilies(data.families);
      setSummary(data.summary);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const openDialog = async (mode, plan) => {
    setDialog({ mode, plan });
    setImpact(null);
    setForm(mode === 'version'
      ? { price_inr: plan.price_inr, site_limit: plan.site_limit, max_users: plan.max_users ?? '', change_reason: '' }
      : { reason: '' });
    if (mode !== 'create') {
      try { setImpact(await api.get(`/owner/plans/${plan.id}/impact`)); } catch { /* preview only */ }
    }
  };

  const close = () => { setDialog(null); setImpact(null); setForm({}); };

  const run = async (fn) => {
    setSaving(true);
    try {
      const data = await fn();
      toast.success(data.message);
      close();
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Plans &amp; Pricing</h2>
          <p className="text-sm text-muted-foreground">
            The plan catalogue, versioned so historical subscriptions keep their price.
          </p>
        </div>
        <Button size="sm" className="gap-1.5" disabled={!canPublish}
          onClick={() => { setDialog({ mode: 'create' }); setForm({}); }}>
          <Plus className="h-4 w-4" /> New plan
        </Button>
      </div>

      <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Prices and limits can never be edited on a live plan. Changing them creates a new
          version; the old version is hidden from new sales while existing subscriptions stay
          on it at the price they bought.
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={Layers} label="Plan families" value={summary.families || 0} hint={`${summary.versions} versions`} />
          <StatCard icon={CheckCircle2} label="Live" value={summary.public || 0} tone="success" />
          <StatCard icon={GitBranch} label="Drafts" value={summary.draft || 0} tone="warning" />
          <StatCard icon={Archive} label="Retired" value={summary.retired || 0} tone="danger" />
        </div>
      )}

      {/* ---------- Families ---------- */}
      <div className="space-y-3">
        {loading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}

        {families.map((f) => {
          const isOpen = open === f.family_key;
          const cur = f.current;
          return (
            <Card key={f.family_key} className="overflow-hidden border-border/60">
              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  onClick={() => setOpen(isOpen ? null : f.family_key)}>
                  {isOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                          : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{f.name}</p>
                      <Badge variant="secondary" className="text-[11px]">v{cur.version}</Badge>
                      <Pill availability={cur.availability} />
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatINR(cur.price_inr)}/mo · {cur.site_limit} site{cur.site_limit === 1 ? '' : 's'}
                      {cur.max_users != null ? ` · ${cur.max_users} users` : ''}
                      {' · '}{f.active_subscriptions} subscriber{f.active_subscriptions === 1 ? '' : 's'}
                    </p>
                  </div>
                </button>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button size="sm" variant="outline" disabled={!canPublish}
                    onClick={() => openDialog('version', cur)}>
                    <GitBranch className="h-3.5 w-3.5" /> New version
                  </Button>
                  {cur.availability === 'draft' && (
                    <Button size="sm" disabled={!canPublish} onClick={() => openDialog('publish', cur)}>
                      Publish
                    </Button>
                  )}
                  {cur.availability !== 'retired' && (
                    <Button size="sm" variant="ghost" className="text-muted-foreground"
                      disabled={!canPublish} onClick={() => openDialog('retire', cur)}>
                      <Archive className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>

              {isOpen && (
                <div className="border-t bg-muted/20 p-4">
                  <p className="mb-2 text-xs font-semibold text-muted-foreground">Version history</p>
                  <div className="space-y-1.5">
                    {f.versions.map((v) => (
                      <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-2.5 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <Badge variant="outline" className="text-[10px]">v{v.version}</Badge>
                          <Pill availability={v.availability} />
                          <span className="font-medium tabular-nums">{formatINR(v.price_inr)}</span>
                          <span className="text-muted-foreground">{v.site_limit} sites</span>
                        </div>
                        <div className="flex items-center gap-3 text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3" /> {v.active_subscriptions}
                          </span>
                          {v.effective_from && <span>from {formatDate(v.effective_from)}</span>}
                          {v.availability === 'draft' && canPublish && (
                            <Button size="sm" variant="outline" className="h-6 text-[11px]"
                              onClick={() => openDialog('publish', v)}>Publish</Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  {f.versions.some((v) => v.change_reason) && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Latest change reason: {f.versions.find((v) => v.change_reason)?.change_reason}
                    </p>
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* ---------- Dialogs ---------- */}
      <Dialog open={Boolean(dialog)} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          {dialog?.mode === 'create' && (
            <>
              <DialogHeader>
                <DialogTitle>New plan</DialogTitle>
                <DialogDescription>Created as a draft — nothing is offered until you publish it.</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2"><Label>Internal key</Label>
                    <Input value={form.family_key || ''} onChange={set('family_key')} placeholder="scale" /></div>
                  <div className="space-y-2"><Label>Name</Label>
                    <Input value={form.name || ''} onChange={set('name')} placeholder="Scale" /></div>
                  <div className="space-y-2"><Label>Monthly price (₹)</Label>
                    <Input type="number" value={form.price_inr || ''} onChange={set('price_inr')} /></div>
                  <div className="space-y-2"><Label>Included sites</Label>
                    <Input type="number" value={form.site_limit || ''} onChange={set('site_limit')} /></div>
                </div>
                <div className="space-y-2"><Label>Public description</Label>
                  <Input value={form.description || ''} onChange={set('description')} /></div>
              </div>
              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={close} disabled={saving}>Cancel</Button>
                <Button disabled={saving || !form.family_key || !form.name || !form.price_inr}
                  onClick={() => run(() => api.post('/owner/plans', {
                    ...form, price_inr: Number(form.price_inr), site_limit: Number(form.site_limit || 0),
                  }))}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />} Create draft
                </Button>
              </DialogFooter>
            </>
          )}

          {dialog?.mode === 'version' && (
            <>
              <DialogHeader>
                <DialogTitle>New version of {dialog.plan.name}</DialogTitle>
                <DialogDescription>
                  Currently v{dialog.plan.version} at {formatINR(dialog.plan.price_inr)}. The new version starts as a draft.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-2"><Label>Price (₹)</Label>
                    <Input type="number" value={form.price_inr ?? ''} onChange={set('price_inr')} /></div>
                  <div className="space-y-2"><Label>Sites</Label>
                    <Input type="number" value={form.site_limit ?? ''} onChange={set('site_limit')} /></div>
                  <div className="space-y-2"><Label>Users</Label>
                    <Input type="number" value={form.max_users ?? ''} onChange={set('max_users')} /></div>
                </div>
                <div className="space-y-2"><Label>Change reason (required)</Label>
                  <Input value={form.change_reason || ''} onChange={set('change_reason')} placeholder="2026 price review" /></div>

                {impact && (
                  <div className="rounded-lg border bg-muted/40 p-3 text-xs">
                    <p className="font-medium">{impact.affected_count} organisation(s) on v{dialog.plan.version}</p>
                    <p className="mt-1 text-muted-foreground">
                      They stay on {formatINR(dialog.plan.price_inr)} — this version keeps serving them.
                    </p>
                  </div>
                )}
              </div>
              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={close} disabled={saving}>Cancel</Button>
                <Button disabled={saving || !form.change_reason?.trim()}
                  onClick={() => run(() => api.post(`/owner/plans/${dialog.plan.id}/version`, {
                    price_inr: Number(form.price_inr),
                    site_limit: Number(form.site_limit),
                    max_users: form.max_users === '' ? null : Number(form.max_users),
                    change_reason: form.change_reason,
                  }))}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />} Create draft version
                </Button>
              </DialogFooter>
            </>
          )}

          {dialog?.mode === 'publish' && (
            <>
              <DialogHeader>
                <DialogTitle>Publish {dialog.plan.name} v{dialog.plan.version}?</DialogTitle>
                <DialogDescription>
                  This becomes the plan offered to new customers at {formatINR(dialog.plan.price_inr)}.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                {impact && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    <p className="flex items-center gap-1.5 font-medium">
                      <AlertTriangle className="h-3.5 w-3.5" /> Affected organisations
                    </p>
                    <p className="mt-1">
                      {impact.affected_count} on this version · {formatINR(impact.mrr_at_risk_inr)} MRR.
                      The current live version is hidden from new sales; its subscribers keep their price.
                    </p>
                  </div>
                )}
                <div className="space-y-2"><Label>Reason (required)</Label>
                  <Input value={form.reason || ''} onChange={set('reason')} placeholder="Approved 2026 pricing" /></div>
              </div>
              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={close} disabled={saving}>Cancel</Button>
                <Button disabled={saving || !form.reason?.trim()}
                  onClick={() => run(() => api.post(`/owner/plans/${dialog.plan.id}/publish`, { reason: form.reason, confirm: true }))}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />} Publish
                </Button>
              </DialogFooter>
            </>
          )}

          {dialog?.mode === 'retire' && (
            <>
              <DialogHeader>
                <DialogTitle>Retire {dialog.plan.name} v{dialog.plan.version}?</DialogTitle>
                <DialogDescription>It stops being offered. Nothing is deleted.</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                {impact && impact.affected_count > 0 && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                    <p className="flex items-center gap-1.5 font-medium">
                      <AlertTriangle className="h-3.5 w-3.5" /> {impact.affected_count} organisation(s) still subscribed
                    </p>
                    <ul className="mt-1 space-y-0.5">
                      {impact.affected_organizations.slice(0, 5).map((o) => <li key={o.id}>· {o.name}</li>)}
                    </ul>
                    <p className="mt-1">Migrate them first — the server refuses unless you force it.</p>
                  </div>
                )}
                <div className="space-y-2"><Label>Reason (required)</Label>
                  <Input value={form.reason || ''} onChange={set('reason')} /></div>
              </div>
              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={close} disabled={saving}>Cancel</Button>
                <Button variant="destructive" disabled={saving || !form.reason?.trim()}
                  onClick={() => run(() => api.post(`/owner/plans/${dialog.plan.id}/retire`, { reason: form.reason, confirm: true }))}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />} Retire
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Plans;
