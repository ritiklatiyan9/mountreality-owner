import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Plug, Webhook, RefreshCw, KeyRound, Loader2, AlertTriangle, CheckCircle2,
  Clock, X, Copy, Lock, Info, PlayCircle,
} from 'lucide-react';
import { api } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { StatCard } from '@/components/StatCard';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const HEALTH_META = {
  healthy:        { label: 'Healthy',        pill: 'border-emerald-200 bg-emerald-50 text-emerald-700', icon: CheckCircle2 },
  idle:           { label: 'No traffic',     pill: 'border-slate-200 bg-slate-50 text-slate-600',       icon: Clock },
  degraded:       { label: 'Degraded',       pill: 'border-amber-200 bg-amber-50 text-amber-700',       icon: AlertTriangle },
  not_configured: { label: 'Not configured', pill: 'border-red-200 bg-red-50 text-red-700',             icon: AlertTriangle },
};

const Integrations = () => {
  const { can } = useAuth();
  const [data, setData] = useState({ platform: [], tenant_connections: [], summary: {} });
  const [deliveries, setDeliveries] = useState({ deliveries: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState('all');
  const [detail, setDetail] = useState(null);
  const [rotation, setRotation] = useState(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const canManage = can('integration.manage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (state !== 'all') p.set('state', state);
      const [i, d] = await Promise.all([
        api.get('/owner/integrations'),
        api.get(`/owner/integrations/deliveries?${p.toString()}`),
      ]);
      setData(i);
      setDeliveries(d);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [state]);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const open = async (id) => {
    try { setDetail(await api.get(`/owner/integrations/deliveries/${id}`)); }
    catch (err) { toast.error(err.message); }
  };

  const replay = async (id) => {
    const r = window.prompt('Reason for replaying this delivery?');
    if (!r?.trim()) return;
    try {
      const d = await api.post(`/owner/integrations/deliveries/${id}/replay`, { reason: r });
      toast.success(d.message, { description: `${d.duration_ms}ms` });
      if (detail) await open(id);
      load();
    } catch (err) { toast.error(err.message); }
  };

  const planRotation = async (providerKey) => {
    setSaving(true);
    try {
      setRotation(await api.post('/owner/integrations/rotate-secret', { provider_key: providerKey, reason }));
      setReason('');
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const s = data.summary || {};

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Integrations &amp; Webhooks</h2>
        <p className="text-sm text-muted-foreground">
          Provider health, webhook deliveries and signing-secret rotation.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Signing secrets live in the environment and are never stored or returned —
          only the variable name is shown. During a rotation both the current and previous
          secret are accepted, so in-flight deliveries are not rejected.
        </span>
      </div>

      {loading && !data.platform.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={Plug} label="Providers" value={`${s.platform_configured || 0}/${s.platform_total || 0}`} hint="configured" />
          <StatCard icon={Webhook} label="Deliveries" value={s.deliveries_received || 0} hint="received" tone="success" />
          <StatCard icon={AlertTriangle} label="Errored" value={s.deliveries_errored || 0} tone="danger" />
          <StatCard icon={Plug} label="Tenant links" value={s.tenant_connections || 0} tone="warning" />
        </div>
      )}

      {/* ---------- Providers ---------- */}
      <Card className="border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Platform providers</CardTitle>
          <CardDescription>Configured by environment variable, not in the database.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {loading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}

          {data.platform.map((p) => {
            const m = HEALTH_META[p.health] || HEALTH_META.idle;
            const Icon = m.icon;
            return (
              <div key={p.key} className={cn('flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between',
                p.health === 'not_configured' && 'border-amber-200 bg-amber-50/50')}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{p.label}</p>
                    <Badge variant="outline" className={cn('text-[11px]', m.pill)}>
                      <Icon className="mr-1 h-3 w-3" />{m.label}
                    </Badge>
                    {p.rotating && (
                      <Badge variant="outline" className="border-violet-200 bg-violet-50 text-[10px] text-violet-700">Rotating</Badge>
                    )}
                  </div>
                  {p.endpoint && <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{p.endpoint}</p>}
                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                    {p.required_variables.map((v) => (
                      <span key={v} className={cn(p.missing_variables.includes(v) && 'text-amber-700 line-through')}>{v} </span>
                    ))}
                  </p>
                  {p.deliveries && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {p.deliveries.received} received · {p.deliveries.verified} verified · {p.deliveries.errored} errored
                      {p.deliveries.last_received ? ` · last ${formatDateTime(p.deliveries.last_received)}` : ''}
                    </p>
                  )}
                </div>
                {p.secret_reference && (
                  <Button variant="outline" size="sm" className="h-8 shrink-0 gap-1.5" disabled={!canManage}
                    onClick={() => { setReason(''); setRotation({ pending: p }); }}>
                    <KeyRound className="h-3.5 w-3.5" /> Rotate secret
                  </Button>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* ---------- Deliveries ---------- */}
      <Card className="overflow-hidden border-border/60">
        <div className="flex flex-col gap-3 border-b bg-muted/30 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-medium">Webhook deliveries</p>
            <p className="text-xs text-muted-foreground">Inbound events, with replay.</p>
          </div>
          <Tabs value={state} onValueChange={setState}>
            <TabsList>
              <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
              <TabsTrigger value="processed" className="text-xs">Processed</TabsTrigger>
              <TabsTrigger value="errored" className="text-xs">Errored</TabsTrigger>
              <TabsTrigger value="pending" className="text-xs">Pending</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-3 pl-4">Received</TableHead>
                    <TableHead className="py-3">Event</TableHead>
                    <TableHead className="py-3">Signature</TableHead>
                    <TableHead className="py-3">Ledger</TableHead>
                    <TableHead className="py-3">Replays</TableHead>
                    <TableHead className="py-3">State</TableHead>
                    <TableHead className="py-3 pr-4 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deliveries.deliveries.length === 0 && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={7} className="py-16 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                          <Webhook className="h-6 w-6 text-muted-foreground/60" />
                        </div>
                        <p className="mt-3 text-sm font-medium">No deliveries yet</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Events appear here once the provider starts sending them.
                        </p>
                      </TableCell>
                    </TableRow>
                  )}

                  {deliveries.deliveries.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="py-3 pl-4">
                        <p className="whitespace-nowrap text-sm">{formatDateTime(d.received_at)}</p>
                        <p className="text-xs text-muted-foreground">#{d.id}</p>
                      </TableCell>
                      <TableCell className="py-3">
                        <Badge variant="secondary" className="font-mono text-[11px]">{d.event_type}</Badge>
                      </TableCell>
                      <TableCell className="py-3">
                        {d.signature_verified
                          ? <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[11px] text-emerald-700">Verified</Badge>
                          : <Badge variant="outline" className="border-red-200 bg-red-50 text-[11px] text-red-700">Unverified</Badge>}
                      </TableCell>
                      <TableCell className="py-3 text-sm tabular-nums">{d.ledger_rows}</TableCell>
                      <TableCell className="py-3 text-sm tabular-nums">
                        {d.replay_count > 0
                          ? <span>{d.replay_count}<span className="ml-1 text-xs text-muted-foreground">({d.last_duration_ms}ms)</span></span>
                          : <span className="text-muted-foreground/60">—</span>}
                      </TableCell>
                      <TableCell className="py-3">
                        {d.process_error
                          ? <Badge variant="outline" className="border-red-200 bg-red-50 text-[11px] text-red-700">Error</Badge>
                          : d.processed_at
                            ? <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[11px] text-emerald-700">Processed</Badge>
                            : <Badge variant="outline" className="border-amber-200 bg-amber-50 text-[11px] text-amber-700">Pending</Badge>}
                      </TableCell>
                      <TableCell className="py-3 pr-4">
                        <div className="flex justify-end gap-1.5">
                          <Button variant="ghost" size="sm" className="h-8 gap-1.5" onClick={() => open(d.id)}>
                            <Info className="h-3.5 w-3.5" /> View
                          </Button>
                          <Button variant="outline" size="sm" className="h-8 gap-1.5"
                            disabled={!canManage || !d.signature_verified}
                            onClick={() => replay(d.id)}>
                            <PlayCircle className="h-3.5 w-3.5" /> Replay
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
        {!loading && deliveries.total > 0 && (
          <div className="border-t bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
            {deliveries.deliveries.length} of {deliveries.total} deliveries
          </div>
        )}
      </Card>

      {/* ---------- Delivery detail ---------- */}
      <Dialog open={Boolean(detail)} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-base">{detail.delivery.event_type}</span>
                  {detail.delivery.signature_verified
                    ? <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[11px] text-emerald-700">Verified</Badge>
                    : <Badge variant="outline" className="border-red-200 bg-red-50 text-[11px] text-red-700">Unverified</Badge>}
                </DialogTitle>
                <DialogDescription>
                  {detail.delivery.provider} · {detail.delivery.event_id} · {formatDateTime(detail.delivery.received_at)}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid gap-3 rounded-lg border bg-muted/30 p-3 text-xs sm:grid-cols-3">
                  <div><p className="text-muted-foreground">Processed</p><p className="mt-0.5 font-medium">{detail.delivery.processed_at ? formatDateTime(detail.delivery.processed_at) : 'Pending'}</p></div>
                  <div><p className="text-muted-foreground">Replays</p><p className="mt-0.5 font-medium">{detail.delivery.replay_count || 0}</p></div>
                  <div><p className="text-muted-foreground">Last duration</p><p className="mt-0.5 font-medium">{detail.delivery.last_duration_ms ? `${detail.delivery.last_duration_ms}ms` : '—'}</p></div>
                </div>

                {detail.delivery.process_error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                    {detail.delivery.process_error}
                  </div>
                )}

                {detail.ledger_rows?.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-sm font-medium">Ledger entries</p>
                    {detail.ledger_rows.map((r) => (
                      <div key={r.id} className="flex items-center justify-between rounded border p-2.5 text-xs">
                        <span>#{r.id} · {r.kind} · {r.status}</span>
                        <span className="font-mono">{r.provider_payment_id}</span>
                      </div>
                    ))}
                  </div>
                )}

                <Separator />
                <div>
                  <p className="mb-1.5 text-sm font-medium">Stored payload</p>
                  <pre className="max-h-64 overflow-auto rounded-lg border bg-muted/40 p-3 text-[11px]">
                    {JSON.stringify(detail.delivery.payload, null, 2)}
                  </pre>
                </div>
              </div>

              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={() => setDetail(null)}>Close</Button>
                <Button disabled={!canManage || !detail.delivery.signature_verified}
                  onClick={() => replay(detail.delivery.id)}>
                  <PlayCircle className="h-4 w-4" /> Replay
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ---------- Rotation ---------- */}
      <Dialog open={Boolean(rotation)} onOpenChange={(o) => { if (!o) { setRotation(null); setReason(''); } }}>
        <DialogContent className="sm:max-w-lg">
          {rotation?.pending && (
            <>
              <DialogHeader>
                <DialogTitle>Rotate signing secret</DialogTitle>
                <DialogDescription>{rotation.pending.label}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  Secrets live in the environment, so this generates a candidate and the exact
                  steps — it cannot change the value for you.
                </div>
                <div className="space-y-2">
                  <Label>Reason (required)</Label>
                  <Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
                </div>
              </div>
              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={() => setRotation(null)} disabled={saving}>Cancel</Button>
                <Button disabled={saving || !reason.trim()} onClick={() => planRotation(rotation.pending.key)}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />} Generate plan
                </Button>
              </DialogFooter>
            </>
          )}

          {rotation?.candidate_secret && (
            <>
              <DialogHeader>
                <DialogTitle>Rotation plan — {rotation.provider}</DialogTitle>
                <DialogDescription>Shown once. It is not stored anywhere.</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-3">
                  <code className="min-w-0 flex-1 break-all font-mono text-xs">{rotation.candidate_secret}</code>
                  <Button variant="outline" size="icon" className="h-8 w-8 shrink-0"
                    onClick={() => { navigator.clipboard.writeText(rotation.candidate_secret).then(() => toast.success('Copied')); }}>
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <ol className="space-y-1.5 text-xs">
                  {rotation.procedure.map((step, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">{i + 1}</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
                <p className="text-xs text-muted-foreground">{rotation.note}</p>
              </div>
              <DialogFooter>
                <Button onClick={() => { setRotation(null); load(); }}>Done</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Integrations;
