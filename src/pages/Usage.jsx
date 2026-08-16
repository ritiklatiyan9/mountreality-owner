import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Gauge, AlertTriangle, Sparkles, Download, RefreshCw, Loader2, Lock,
  ShieldCheck, ShieldOff, Clock, Plus,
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { StatCard } from '@/components/StatCard';
import { formatDateTime, initials } from '@/lib/format';
import { cn } from '@/lib/utils';

const SOURCE_META = {
  plan:        { label: 'Plan',        pill: 'border-slate-200 bg-slate-50 text-slate-600' },
  override:    { label: 'Override',    pill: 'border-indigo-200 bg-indigo-50 text-indigo-700' },
  add_on:      { label: 'Add-on',      pill: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  promotional: { label: 'Promotional', pill: 'border-amber-200 bg-amber-50 text-amber-700' },
};

/** Usage bar against an included limit; null limit renders as unlimited. */
const UsageBar = ({ used, limit }) => {
  if (limit == null) {
    return <span className="text-xs text-muted-foreground">{used} · unlimited</span>;
  }
  const pct = Math.min(100, Math.round((used / limit) * 100));
  const over = used > limit;
  const near = !over && pct >= 80;
  return (
    <div className="min-w-[92px]">
      <p className={cn('text-sm tabular-nums', over && 'font-medium text-red-600', near && 'font-medium text-amber-600')}>
        {used}<span className="text-muted-foreground">/{limit}</span>
      </p>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
        <div className={cn('h-full rounded-full', over ? 'bg-red-500' : near ? 'bg-amber-500' : 'bg-primary')}
          style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

const Usage = () => {
  const { can } = useAuth();
  const [data, setData] = useState({ records: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [granting, setGranting] = useState(false);
  const [form, setForm] = useState({ source: 'override', enabled: 'true' });
  const [saving, setSaving] = useState(false);

  const canOverride = can('entitlement.override');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api.get('/owner/usage'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const openDetail = async (orgId) => {
    try { setDetail(await api.get(`/owner/usage/${orgId}`)); }
    catch (err) { toast.error(err.message); }
  };

  const recalc = async (orgId) => {
    try {
      const d = await api.post(`/owner/usage/${orgId}/recalculate`, {});
      toast.success(d.message);
      await openDetail(orgId);
      load();
    } catch (err) { toast.error(err.message); }
  };

  const grant = async () => {
    setSaving(true);
    try {
      const body = {
        feature_key: form.feature_key,
        source: form.source,
        reason: form.reason,
        enabled: form.enabled === 'true',
        expires_at: form.expires_at || undefined,
      };
      if (form.limit_value) body.limit_value = Number(form.limit_value);
      const d = await api.post(`/owner/usage/${detail.organization.id}/overrides`, body);
      toast.success(d.message);
      setGranting(false);
      setForm({ source: 'override', enabled: 'true' });
      await openDetail(detail.organization.id);
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const revoke = async (id) => {
    const reason = window.prompt('Reason for revoking this entitlement?');
    if (!reason?.trim()) return;
    try {
      const d = await api.delete(`/owner/usage/overrides/${id}`, { reason });
      toast.success(d.message);
      await openDetail(detail.organization.id);
      load();
    } catch (err) { toast.error(err.message); }
  };

  const exportCsv = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || ''}/owner/usage/export`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('ownerToken')}` },
      });
      if (!res.ok) throw new Error('Export failed');
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url; a.download = `usage-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
      URL.revokeObjectURL(url);
      toast.success('Usage exported');
    } catch (err) { toast.error(err.message); }
  };

  const s = data.summary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Usage &amp; Entitlements</h2>
          <p className="text-sm text-muted-foreground">
            What each organisation is entitled to, and what it is actually consuming.
          </p>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={exportCsv}>
          <Download className="h-4 w-4" /> Export usage
        </Button>
      </div>

      <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Usage is counted live from the database, so these figures cannot drift.
          Entitlements resolve as plan default, then any active override.
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={Gauge} label="Organisations" value={s.organizations || 0} />
          <StatCard icon={AlertTriangle} label="Over limit" value={s.over_limit || 0} tone="danger" />
          <StatCard icon={Clock} label="Near limit" value={s.near_limit || 0} hint="80% or more" tone="warning" />
          <StatCard icon={Sparkles} label="With overrides" value={s.with_overrides || 0} tone="success" />
        </div>
      )}

      <Card className="overflow-hidden border-border/60">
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
                    <TableHead className="py-3">Sites</TableHead>
                    <TableHead className="py-3">Users</TableHead>
                    <TableHead className="py-3 text-right">Plots</TableHead>
                    <TableHead className="py-3">Overrides</TableHead>
                    <TableHead className="py-3 pr-4 text-right">Manage</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.records.map((r) => (
                    <TableRow key={r.organization_id}>
                      <TableCell className="py-3 pl-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">
                            {initials(r.organization_name)}
                          </div>
                          <p className="truncate text-sm font-medium">{r.organization_name}</p>
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        {r.plan_name
                          ? <Badge variant="secondary" className="font-medium">{r.plan_name}</Badge>
                          : <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">No plan</Badge>}
                      </TableCell>
                      <TableCell className="py-3"><UsageBar used={r.sites} limit={r.site_limit} /></TableCell>
                      <TableCell className="py-3"><UsageBar used={r.users} limit={r.max_users} /></TableCell>
                      <TableCell className="py-3 text-right text-sm tabular-nums">{r.plots}</TableCell>
                      <TableCell className="py-3">
                        {r.active_overrides > 0
                          ? <Badge variant="outline" className="border-indigo-200 bg-indigo-50 text-indigo-700">{r.active_overrides}</Badge>
                          : <span className="text-xs text-muted-foreground/60">—</span>}
                      </TableCell>
                      <TableCell className="py-3 pr-4 text-right">
                        <Button variant="outline" size="sm" className="h-8" onClick={() => openDetail(r.organization_id)}>
                          Entitlements
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
        {!loading && data.measured_at && (
          <div className="border-t bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
            Measured {formatDateTime(data.measured_at)}
          </div>
        )}
      </Card>

      {/* ---------- Detail ---------- */}
      <Dialog open={Boolean(detail)} onOpenChange={(o) => { if (!o) { setDetail(null); setGranting(false); } }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle>{detail.organization.name}</DialogTitle>
                <DialogDescription>
                  {detail.plan?.plan_name || 'No active plan'} · last calculated{' '}
                  {detail.last_calculated_at ? formatDateTime(detail.last_calculated_at) : 'never'}
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => recalc(detail.organization.id)}>
                  <RefreshCw className="h-3.5 w-3.5" /> Recalculate usage
                </Button>
                <Button size="sm" variant="outline" disabled={!canOverride} onClick={() => setGranting((g) => !g)}>
                  <Plus className="h-3.5 w-3.5" /> Grant entitlement
                </Button>
              </div>

              {granting && (
                <div className="space-y-3 rounded-lg border p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Feature</Label>
                      <Select value={form.feature_key || ''} onValueChange={(v) => setForm((f) => ({ ...f, feature_key: v }))}>
                        <SelectTrigger><SelectValue placeholder="Select a feature" /></SelectTrigger>
                        <SelectContent>
                          {detail.features.map((f) => (
                            <SelectItem key={f.feature_key} value={f.feature_key}>{f.display_name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Source</Label>
                      <Select value={form.source} onValueChange={(v) => setForm((f) => ({ ...f, source: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="override">Override</SelectItem>
                          <SelectItem value="add_on">Add-on</SelectItem>
                          <SelectItem value="promotional">Promotional</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Enabled</Label>
                      <Select value={form.enabled} onValueChange={(v) => setForm((f) => ({ ...f, enabled: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="true">Enabled</SelectItem>
                          <SelectItem value="false">Disabled</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Limit <span className="font-normal text-muted-foreground">(optional)</span></Label>
                      <Input type="number" value={form.limit_value || ''}
                        onChange={(e) => setForm((f) => ({ ...f, limit_value: e.target.value }))} />
                    </div>
                    <div className="space-y-2">
                      <Label>Expires <span className="font-normal text-muted-foreground">(optional)</span></Label>
                      <Input type="date" value={form.expires_at || ''}
                        onChange={(e) => setForm((f) => ({ ...f, expires_at: e.target.value }))} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Reason (required)</Label>
                    <Input value={form.reason || ''} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
                      placeholder="Why is this granted?" />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setGranting(false)} disabled={saving}>Cancel</Button>
                    <Button size="sm" disabled={saving || !form.feature_key || !form.reason?.trim()} onClick={grant}>
                      {saving && <Loader2 className="h-4 w-4 animate-spin" />} Grant
                    </Button>
                  </div>
                </div>
              )}

              <Separator />

              <div>
                <p className="mb-2 text-sm font-medium">Feature entitlements</p>
                <div className="space-y-1.5">
                  {detail.features.map((f) => {
                    const m = SOURCE_META[f.source] || SOURCE_META.plan;
                    return (
                      <div key={f.feature_key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                          {f.enabled
                            ? <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                            : <ShieldOff className="h-4 w-4 shrink-0 text-muted-foreground/50" />}
                          <div className="min-w-0">
                            <p className="truncate text-sm">{f.display_name}</p>
                            <p className="truncate font-mono text-[11px] text-muted-foreground">{f.feature_key}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-muted-foreground">
                            {f.limit_value == null ? 'unlimited' : `limit ${f.limit_value}`}
                          </span>
                          <Badge variant="outline" className={cn('text-[10px]', m.pill)}>{m.label}</Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {detail.overrides.length > 0 && (
                <>
                  <Separator />
                  <div>
                    <p className="mb-2 text-sm font-medium">Override history</p>
                    <div className="space-y-1.5">
                      {detail.overrides.map((o) => (
                        <div key={o.id} className={cn('flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5 text-xs',
                          o.revoked_at && 'opacity-60')}>
                          <div className="min-w-0">
                            <p className="font-medium">
                              {o.feature_key}
                              {o.revoked_at && <span className="ml-1.5 text-red-600">revoked</span>}
                            </p>
                            <p className="truncate text-muted-foreground">{o.reason}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-muted-foreground">
                              {o.effective_to ? `until ${String(o.effective_to).slice(0, 10)}` : 'no expiry'}
                            </span>
                            {!o.revoked_at && canOverride && (
                              <Button size="sm" variant="ghost" className="h-6 text-[11px] text-destructive"
                                onClick={() => revoke(o.id)}>Revoke</Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <DialogFooter>
                <Button variant="outline" onClick={() => { setDetail(null); setGranting(false); }}>Close</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Usage;
