import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Search, X, IndianRupee, CalendarClock, CircleSlash, CreditCard, Loader2,
  ArrowRight, Gift, Ban, TrendingUp, TrendingDown, Info, History,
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { StatCard } from '@/components/StatCard';
import { formatINR, formatDate, formatDateTime, initials } from '@/lib/format';
import { cn } from '@/lib/utils';

const STATE_META = {
  active:     { label: 'Active',     pill: 'border-emerald-200 bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  expiring:   { label: 'Expiring',   pill: 'border-amber-200 bg-amber-50 text-amber-700',       dot: 'bg-amber-500' },
  cancelling: { label: 'Cancelling', pill: 'border-orange-200 bg-orange-50 text-orange-700',    dot: 'bg-orange-500' },
  unpaid:     { label: 'No plan',    pill: 'border-red-200 bg-red-50 text-red-700',             dot: 'bg-red-500' },
};

const StatePill = ({ state }) => {
  const m = STATE_META[state] || STATE_META.active;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium', m.pill)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', m.dot)} /> {m.label}
    </span>
  );
};

const Billing = () => {
  const { can } = useAuth();
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({ total: 0, mrr_inr: 0 });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [state, setState] = useState('all');

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [action, setAction] = useState(null); // 'plan' | 'credit' | 'cancel'

  const [planId, setPlanId] = useState('');
  const [preview, setPreview] = useState(null);
  const [reason, setReason] = useState('');
  const [creditKind, setCreditKind] = useState('credit');
  const [creditAmount, setCreditAmount] = useState('');
  const [creditExpiry, setCreditExpiry] = useState('');
  const [saving, setSaving] = useState(false);

  const canUpdate = can('billing.update');
  const canCredit = can('billing.credit');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/owner/billing');
      setRecords(data.records);
      setSummary(data.summary);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const openDetail = async (orgId) => {
    setDetailLoading(true);
    setDetail({ organization: { id: orgId, name: '…' } });
    try {
      setDetail(await api.get(`/owner/billing/${orgId}`));
    } catch (err) {
      toast.error(err.message);
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const resetAction = () => {
    setAction(null); setPlanId(''); setPreview(null); setReason('');
    setCreditKind('credit'); setCreditAmount(''); setCreditExpiry('');
  };

  /** Proration preview is a dry run — §08 requires it before confirmation. */
  const runPreview = async (nextPlanId) => {
    setPlanId(nextPlanId);
    setPreview(null);
    if (!nextPlanId) return;
    try {
      setPreview(await api.post(`/owner/billing/${detail.organization.id}/preview`, { plan_id: Number(nextPlanId) }));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const submit = async (fn, successReload = true) => {
    setSaving(true);
    try {
      const data = await fn();
      toast.success(data.message);
      resetAction();
      if (successReload) { await openDetail(detail.organization.id); await load(); }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => records.filter((r) => {
    const q = query.trim().toLowerCase();
    const matchesQuery = !q || r.organization_name?.toLowerCase().includes(q) || r.billing_contact?.toLowerCase().includes(q);
    return matchesQuery && (state === 'all' || r.state === state);
  }), [records, query, state]);

  const isFiltered = Boolean(query.trim()) || state !== 'all';
  const sub = detail?.current_subscription;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Subscriptions &amp; Billing</h2>
        <p className="text-sm text-muted-foreground">
          The commercial relationship with each organisation — plan, renewal, usage and credits.
        </p>
      </div>

      {/* ---------- Summary ---------- */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={IndianRupee} label="MRR" value={formatINR(summary.mrr_inr)} hint={`${summary.total} organisations`} tone="success" />
          <StatCard icon={CalendarClock} label="Expiring" value={summary.expiring || 0} hint="within 14 days" tone="warning" />
          <StatCard icon={Ban} label="Cancelling" value={summary.cancelling || 0} hint="at period end" tone="danger" />
          <StatCard icon={CreditCard} label="No plan" value={summary.unpaid || 0} />
        </div>
      )}

      {/* ---------- Table ---------- */}
      <Card className="overflow-hidden border-border/60">
        <div className="flex flex-col gap-3 border-b bg-muted/30 p-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs value={state} onValueChange={setState}>
            <TabsList>
              <TabsTrigger value="all" className="text-xs sm:text-sm">All</TabsTrigger>
              <TabsTrigger value="active" className="text-xs sm:text-sm">Active</TabsTrigger>
              <TabsTrigger value="expiring" className="text-xs sm:text-sm">Expiring</TabsTrigger>
              <TabsTrigger value="cancelling" className="text-xs sm:text-sm">Cancelling</TabsTrigger>
              <TabsTrigger value="unpaid" className="text-xs sm:text-sm">No plan</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex items-center gap-2">
            <div className="relative w-full lg:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search organisation or contact…" value={query}
                onChange={(e) => setQuery(e.target.value)} className="h-9 bg-card pl-9" />
            </div>
            {isFiltered && (
              <Button variant="ghost" size="sm" className="h-9 gap-1 text-muted-foreground"
                onClick={() => { setQuery(''); setState('all'); }}>
                <X className="h-3.5 w-3.5" /> Clear
              </Button>
            )}
          </div>
        </div>

        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-3 pl-4">Organisation</TableHead>
                    <TableHead className="py-3">Plan</TableHead>
                    <TableHead className="py-3">Renews</TableHead>
                    <TableHead className="py-3">Usage</TableHead>
                    <TableHead className="py-3">Credits</TableHead>
                    <TableHead className="py-3">State</TableHead>
                    <TableHead className="py-3 pr-4 text-right">Manage</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={7} className="py-16 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                          <CreditCard className="h-6 w-6 text-muted-foreground/60" />
                        </div>
                        <p className="mt-3 text-sm font-medium">Nothing here</p>
                        <p className="mt-1 text-sm text-muted-foreground">No organisation matches these filters.</p>
                      </TableCell>
                    </TableRow>
                  )}

                  {filtered.map((r) => (
                    <TableRow key={r.organization_id}>
                      <TableCell className="py-3 pl-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">
                            {initials(r.organization_name)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{r.organization_name}</p>
                            <p className="truncate text-xs text-muted-foreground">{r.billing_contact || 'No billing contact'}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        {r.plan_name ? (
                          <>
                            <Badge variant="secondary" className="font-medium">{r.plan_name}</Badge>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {formatINR(r.price_inr)}/{r.billing_cycle === 'annual' ? 'yr' : 'mo'}
                            </p>
                          </>
                        ) : <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">Unpaid</Badge>}
                      </TableCell>
                      <TableCell className="py-3 text-sm">
                        {r.current_period_end ? (
                          <>
                            <p>{formatDate(r.current_period_end)}</p>
                            <p className={cn('text-xs', r.days_left <= 14 ? 'text-amber-600' : 'text-muted-foreground')}>
                              {r.days_left} days
                            </p>
                          </>
                        ) : <span className="text-muted-foreground/60">—</span>}
                      </TableCell>
                      <TableCell className="py-3 text-sm tabular-nums">
                        <p className={cn(r.over_site_limit && 'font-medium text-red-600')}>
                          {r.site_count}{r.site_limit != null ? `/${r.site_limit}` : ''} sites
                        </p>
                        <p className={cn('text-xs', r.over_user_limit ? 'font-medium text-red-600' : 'text-muted-foreground')}>
                          {r.user_count}{r.max_users != null ? `/${r.max_users}` : ''} users
                        </p>
                      </TableCell>
                      <TableCell className="py-3 text-sm tabular-nums">
                        {r.credit_balance_inr > 0
                          ? <span className="font-medium text-emerald-600">{formatINR(r.credit_balance_inr)}</span>
                          : <span className="text-muted-foreground/60">—</span>}
                      </TableCell>
                      <TableCell className="py-3"><StatePill state={r.state} /></TableCell>
                      <TableCell className="py-3 pr-4 text-right">
                        <Button variant="outline" size="sm" className="h-8" onClick={() => openDetail(r.organization_id)}>
                          Manage
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ---------- Detail ---------- */}
      <Dialog open={Boolean(detail)} onOpenChange={(open) => { if (!open) { setDetail(null); resetAction(); } }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {detailLoading && !detail?.current_subscription ? (
            <div className="space-y-3 py-6">
              {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}
            </div>
          ) : detail && (
            <>
              <DialogHeader>
                <DialogTitle>{detail.organization.name}</DialogTitle>
                <DialogDescription>
                  {sub ? `${sub.plan_name} · ${formatINR(sub.price_inr)}/${sub.billing_cycle === 'annual' ? 'yr' : 'mo'} · renews ${formatDate(sub.current_period_end)}`
                       : 'No active subscription'}
                </DialogDescription>
              </DialogHeader>

              {/* Current state */}
              {sub && (
                <div className="grid gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Sites</p>
                    <p className="text-sm font-medium tabular-nums">
                      {detail.usage.sites}{sub.site_limit != null ? ` / ${sub.site_limit}` : ''}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Users</p>
                    <p className="text-sm font-medium tabular-nums">
                      {detail.usage.users}{sub.max_users != null ? ` / ${sub.max_users}` : ''}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Billing interval</p>
                    <p className="text-sm font-medium capitalize">{sub.billing_cycle}</p>
                  </div>
                  {sub.cancel_at_period_end && (
                    <p className="sm:col-span-3 rounded border border-orange-200 bg-orange-50 p-2 text-xs text-orange-700">
                      Cancellation scheduled for {formatDate(sub.current_period_end)}
                      {sub.cancel_reason ? ` — ${sub.cancel_reason}` : ''}
                    </p>
                  )}
                </div>
              )}

              {/* Actions */}
              {sub && !action && (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" disabled={!canUpdate} onClick={() => setAction('plan')}>
                    <ArrowRight className="h-3.5 w-3.5" /> Change plan
                  </Button>
                  <Button size="sm" variant="outline" disabled={!canCredit} onClick={() => setAction('credit')}>
                    <Gift className="h-3.5 w-3.5" /> Credit / discount
                  </Button>
                  <Button size="sm" variant={sub.cancel_at_period_end ? 'outline' : 'destructive'}
                    disabled={!canUpdate} onClick={() => setAction('cancel')}>
                    <Ban className="h-3.5 w-3.5" /> {sub.cancel_at_period_end ? 'Resume' : 'Cancel at period end'}
                  </Button>
                </div>
              )}

              {/* Change plan + proration preview */}
              {action === 'plan' && (
                <div className="space-y-3 rounded-lg border p-3">
                  <div className="space-y-2">
                    <Label>New plan</Label>
                    <Select value={planId} onValueChange={runPreview}>
                      <SelectTrigger><SelectValue placeholder="Select a plan" /></SelectTrigger>
                      <SelectContent>
                        {detail.plans.filter((p) => p.id !== sub.plan_id).map((p) => (
                          <SelectItem key={p.id} value={String(p.id)}>
                            {p.name} — {formatINR(p.price_inr)}/mo
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {preview && (
                    <div className="space-y-2 rounded-lg bg-muted/40 p-3 text-sm">
                      <div className="flex items-center gap-2 font-medium">
                        {preview.proration.direction === 'upgrade'
                          ? <TrendingUp className="h-4 w-4 text-emerald-600" />
                          : <TrendingDown className="h-4 w-4 text-amber-600" />}
                        {preview.before.plan_name} → {preview.after.plan_name}
                      </div>
                      <Separator />
                      <div className="grid grid-cols-2 gap-1 text-xs">
                        <span className="text-muted-foreground">Remaining period</span>
                        <span className="text-right tabular-nums">{preview.proration.remaining_days} of {preview.proration.total_days} days</span>
                        <span className="text-muted-foreground">Unused credit</span>
                        <span className="text-right tabular-nums">−{formatINR(preview.proration.unused_credit_inr)}</span>
                        <span className="text-muted-foreground">New plan charge</span>
                        <span className="text-right tabular-nums">{formatINR(preview.proration.new_plan_charge_inr)}</span>
                      </div>
                      <Separator />
                      <div className="flex justify-between font-semibold">
                        <span>{preview.proration.amount_due_inr >= 0 ? 'Amount due' : 'Credit back'}</span>
                        <span className="tabular-nums">{formatINR(Math.abs(preview.proration.amount_due_inr))}</span>
                      </div>
                      {preview.warnings.length > 0 && (
                        <div className="rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-700">
                          {preview.warnings.map((w) => <p key={w}>{w}</p>)}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="reason">Reason (required)</Label>
                    <Input id="reason" value={reason} onChange={(e) => setReason(e.target.value)}
                      placeholder="Why is this plan changing?" />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={resetAction} disabled={saving}>Cancel</Button>
                    <Button size="sm" disabled={saving || !planId || !reason.trim()}
                      onClick={() => submit(() => api.post(`/owner/billing/${detail.organization.id}/change-plan`,
                        { plan_id: Number(planId), reason }))}>
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Confirm change
                    </Button>
                  </div>
                </div>
              )}

              {/* Credit / discount */}
              {action === 'credit' && (
                <div className="space-y-3 rounded-lg border p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Type</Label>
                      <Select value={creditKind} onValueChange={setCreditKind}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="credit">Credit (₹)</SelectItem>
                          <SelectItem value="discount">Discount (%)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>{creditKind === 'credit' ? 'Amount (₹)' : 'Percent off'}</Label>
                      <Input type="number" min="1" value={creditAmount} onChange={(e) => setCreditAmount(e.target.value)} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Expires (optional)</Label>
                    <Input type="date" value={creditExpiry} onChange={(e) => setCreditExpiry(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Reason (required)</Label>
                    <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this granted?" />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={resetAction} disabled={saving}>Cancel</Button>
                    <Button size="sm" disabled={saving || !creditAmount || !reason.trim()}
                      onClick={() => submit(() => api.post(`/owner/billing/${detail.organization.id}/credits`, {
                        kind: creditKind,
                        ...(creditKind === 'credit' ? { amount_inr: Number(creditAmount) } : { percent_off: Number(creditAmount) }),
                        reason, expires_at: creditExpiry || undefined,
                      }))}>
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Grant
                    </Button>
                  </div>
                </div>
              )}

              {/* Cancel / resume */}
              {action === 'cancel' && (
                <div className="space-y-3 rounded-lg border p-3">
                  <p className="text-sm">
                    {sub.cancel_at_period_end
                      ? 'Clear the scheduled cancellation? The subscription will renew as normal.'
                      : `Access continues until ${formatDate(sub.current_period_end)}, then the subscription ends. Nothing is deleted.`}
                  </p>
                  {!sub.cancel_at_period_end && (
                    <div className="space-y-2">
                      <Label>Reason (required)</Label>
                      <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this cancelling?" />
                    </div>
                  )}
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={resetAction} disabled={saving}>Back</Button>
                    <Button size="sm" variant={sub.cancel_at_period_end ? 'default' : 'destructive'}
                      disabled={saving || (!sub.cancel_at_period_end && !reason.trim())}
                      onClick={() => submit(() => api.post(`/owner/billing/${detail.organization.id}/cancel`,
                        { cancel: !sub.cancel_at_period_end, reason }))}>
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      {sub.cancel_at_period_end ? 'Resume subscription' : 'Schedule cancellation'}
                    </Button>
                  </div>
                </div>
              )}

              {/* Credits list */}
              {detail.credits?.length > 0 && (
                <>
                  <Separator />
                  <div>
                    <p className="mb-2 text-sm font-medium">Credits &amp; discounts</p>
                    <div className="space-y-1.5">
                      {detail.credits.map((c) => (
                        <div key={c.id} className={cn('flex items-start justify-between gap-3 rounded-lg border p-2.5 text-xs',
                          c.revoked_at && 'opacity-60')}>
                          <div className="min-w-0">
                            <p className="font-medium">
                              {c.kind === 'credit' ? formatINR(c.amount_inr) : `${c.percent_off}% off`}
                              {c.revoked_at && <span className="ml-1.5 text-red-600">revoked</span>}
                            </p>
                            <p className="truncate text-muted-foreground">{c.reason}</p>
                          </div>
                          <span className="shrink-0 text-muted-foreground">
                            {c.expires_at ? `expires ${formatDate(c.expires_at)}` : 'no expiry'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* History */}
              <Separator />
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                  <History className="h-3.5 w-3.5" /> Change timeline
                </p>
                <div className="space-y-1.5">
                  {detail.history.map((h) => (
                    <div key={h.id} className="flex items-center justify-between gap-3 rounded-lg border p-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium">
                          {h.plan_name}
                          <Badge variant="outline" className="ml-1.5 text-[10px] capitalize">{h.status}</Badge>
                        </p>
                        <p className="text-muted-foreground">
                          {h.current_period_start ? `${formatDate(h.current_period_start)} → ${formatDate(h.current_period_end)}` : 'never activated'}
                        </p>
                      </div>
                      <span className="shrink-0 text-muted-foreground">{formatDateTime(h.created_at)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Refunds and payment retries are not available here — payment status comes
                from verified provider webhooks, so those require the Razorpay integration.
              </p>

              <DialogFooter>
                <Button variant="outline" onClick={() => { setDetail(null); resetAction(); }}>Close</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Billing;
