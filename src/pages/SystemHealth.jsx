import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Activity, AlertTriangle, CheckCircle2, HelpCircle, XCircle, Plus, Loader2,
  Info, Link2, Clock, RefreshCw,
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { StatCard } from '@/components/StatCard';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const STATUS_META = {
  healthy:  { label: 'Healthy',  icon: CheckCircle2,   pill: 'border-emerald-200 bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  degraded: { label: 'Degraded', icon: AlertTriangle,  pill: 'border-amber-200 bg-amber-50 text-amber-700',       dot: 'bg-amber-500' },
  down:     { label: 'Down',     icon: XCircle,        pill: 'border-red-200 bg-red-50 text-red-700',             dot: 'bg-red-500' },
  unknown:  { label: 'Unknown',  icon: HelpCircle,     pill: 'border-slate-200 bg-slate-50 text-slate-600',       dot: 'bg-slate-400' },
};

const SEVERITY_META = {
  minor:    'border-slate-200 bg-slate-50 text-slate-600',
  major:    'border-amber-200 bg-amber-50 text-amber-700',
  critical: 'border-red-200 bg-red-50 text-red-700',
};

const STEPS = ['detected', 'acknowledged', 'mitigated', 'resolved'];

const SystemHealth = () => {
  const { can } = useAuth();
  const [data, setData] = useState({ services: [], incidents: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [form, setForm] = useState({ severity: 'minor' });
  const [detail, setDetail] = useState(null);
  const [saving, setSaving] = useState(false);

  const canAct = can('system.read');

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await api.get('/owner/health')); }
    catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const openDetail = async (id) => {
    try { setDetail(await api.get(`/owner/health/incidents/${id}`)); }
    catch (err) { toast.error(err.message); }
  };

  const create = async () => {
    setSaving(true);
    try {
      const d = await api.post('/owner/health/incidents', form);
      toast.success(d.message);
      setOpening(false);
      setForm({ severity: 'minor' });
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const advance = async (id, status) => {
    const note = window.prompt(`Note for "${status}" (required):`);
    if (!note?.trim()) return;
    try {
      const d = await api.patch(`/owner/health/incidents/${id}`, { status, note });
      toast.success(d.message);
      if (detail) await openDetail(id);
      load();
    } catch (err) { toast.error(err.message); }
  };

  const s = data.summary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">System Health</h2>
          <p className="text-sm text-muted-foreground">
            Service status, uptime trends and the incident timeline.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={load} disabled={loading}>
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} /> Re-probe
          </Button>
          <Button size="sm" className="gap-1.5" disabled={!canAct} onClick={() => setOpening(true)}>
            <Plus className="h-4 w-4" /> Open incident
          </Button>
        </div>
      </div>

      {data.coverage_note && (
        <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{data.coverage_note}</span>
        </div>
      )}

      {loading && !data.services.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={CheckCircle2} label="Healthy" value={s.healthy || 0} tone="success" />
          <StatCard icon={AlertTriangle} label="Degraded" value={s.degraded || 0} tone="warning" />
          <StatCard icon={XCircle} label="Down" value={s.down || 0} tone="danger" />
          <StatCard icon={Activity} label="Open incidents" value={s.open_incidents || 0} />
        </div>
      )}

      {/* ---------- Services ---------- */}
      <div className="space-y-2">
        {loading && !data.services.length &&
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}

        {data.services.map((svc) => {
          const m = STATUS_META[svc.status] || STATUS_META.unknown;
          const Icon = m.icon;
          return (
            <Card key={svc.service} className={cn('border-border/60',
              svc.status === 'down' && 'border-red-200 bg-red-50/40',
              svc.status === 'degraded' && 'border-amber-200 bg-amber-50/40')}>
              <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Icon className={cn('h-4 w-4',
                      svc.status === 'healthy' && 'text-emerald-600',
                      svc.status === 'degraded' && 'text-amber-600',
                      svc.status === 'down' && 'text-red-600',
                      svc.status === 'unknown' && 'text-slate-400')} />
                    <p className="text-sm font-semibold capitalize">{svc.service}</p>
                    <Badge variant="outline" className={cn('text-[11px]', m.pill)}>{m.label}</Badge>
                    {svc.latency_ms != null && svc.latency_ms > 0 && (
                      <Badge variant="secondary" className="text-[10px]">{svc.latency_ms}ms</Badge>
                    )}
                    {svc.current_incident && (
                      <Badge variant="outline" className="border-red-200 bg-red-50 text-[10px] text-red-700">
                        incident #{svc.current_incident.id}
                      </Badge>
                    )}
                  </div>
                  {svc.detail?.note && <p className="mt-1 text-xs text-muted-foreground">{svc.detail.note}</p>}
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-muted-foreground">
                    {Object.entries(svc.detail || {})
                      .filter(([k, v]) => k !== 'note' && k !== 'slow_query_note' && v != null && typeof v !== 'object')
                      .map(([k, v]) => <span key={k}>{k.replace(/_/g, ' ')}: <span className="font-medium">{String(v)}</span></span>)}
                  </div>
                </div>

                <div className="flex shrink-0 gap-4 text-center text-xs">
                  {[['5m', svc.trend?.uptime_5m], ['1h', svc.trend?.uptime_1h], ['24h', svc.trend?.uptime_24h]].map(([label, val]) => (
                    <div key={label}>
                      <p className="text-muted-foreground">{label}</p>
                      <p className={cn('font-semibold tabular-nums',
                        val == null ? 'text-muted-foreground/50' : val === 100 ? 'text-emerald-600' : 'text-amber-600')}>
                        {val == null ? '—' : `${val}%`}
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* ---------- Incidents ---------- */}
      <Card className="border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Incidents</CardTitle>
          <CardDescription>Open incidents and anything resolved in the last 7 days.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {data.incidents.length === 0 && (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No incidents. Open one when something needs a tracked response.
            </p>
          )}
          {data.incidents.map((i) => (
            <div key={i.id} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium">#{i.id} {i.title}</p>
                  <Badge variant="outline" className={cn('text-[10px] capitalize', SEVERITY_META[i.severity])}>{i.severity}</Badge>
                  <Badge variant="secondary" className="text-[10px] capitalize">{i.status}</Badge>
                  {i.linked_tickets > 0 && (
                    <Badge variant="outline" className="text-[10px]">
                      <Link2 className="mr-1 h-3 w-3" />{i.linked_tickets} ticket(s)
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {i.service} · detected {formatDateTime(i.detected_at)}
                  {i.owner_name ? ` · ${i.owner_name}` : ''}
                </p>
              </div>
              <div className="flex shrink-0 gap-1.5">
                <Button variant="ghost" size="sm" className="h-8" onClick={() => openDetail(i.id)}>Timeline</Button>
                {i.status !== 'resolved' && canAct && (
                  <Button variant="outline" size="sm" className="h-8"
                    onClick={() => advance(i.id, STEPS[STEPS.indexOf(i.status) + 1])}>
                    Mark {STEPS[STEPS.indexOf(i.status) + 1]}
                  </Button>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* ---------- Open incident ---------- */}
      <Dialog open={opening} onOpenChange={setOpening}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Open an incident</DialogTitle>
            <DialogDescription>Starts the timeline at "detected".</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input value={form.title || ''} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Service</Label>
                <Select value={form.service || ''} onValueChange={(v) => setForm((f) => ({ ...f, service: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {data.services.map((s2) => (
                      <SelectItem key={s2.service} value={s2.service}>{s2.service}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Severity</Label>
                <Select value={form.severity} onValueChange={(v) => setForm((f) => ({ ...f, severity: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="minor">Minor</SelectItem>
                    <SelectItem value="major">Major</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>What was detected</Label>
              <Input value={form.summary || ''} onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))} />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setOpening(false)} disabled={saving}>Cancel</Button>
            <Button disabled={saving || !form.title || !form.service} onClick={create}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Open incident
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------- Timeline ---------- */}
      <Dialog open={Boolean(detail)} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  #{detail.incident.id} {detail.incident.title}
                  <Badge variant="outline" className={cn('text-[10px] capitalize', SEVERITY_META[detail.incident.severity])}>
                    {detail.incident.severity}
                  </Badge>
                </DialogTitle>
                <DialogDescription>{detail.incident.service}</DialogDescription>
              </DialogHeader>

              <div className="grid gap-3 rounded-lg border bg-muted/30 p-3 text-xs sm:grid-cols-3">
                {[['To acknowledge', detail.durations_seconds.to_acknowledge],
                  ['To mitigate', detail.durations_seconds.to_mitigate],
                  ['To resolve', detail.durations_seconds.to_resolve]].map(([label, v]) => (
                  <div key={label}>
                    <p className="text-muted-foreground">{label}</p>
                    <p className="mt-0.5 font-medium tabular-nums">
                      {v == null ? '—' : v < 60 ? `${v}s` : `${Math.round(v / 60)}m`}
                    </p>
                  </div>
                ))}
              </div>

              <div>
                <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                  <Clock className="h-3.5 w-3.5" /> Timeline
                </p>
                <div className="space-y-1.5">
                  {detail.events.map((e) => (
                    <div key={e.id} className="rounded border p-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-medium capitalize">{e.event_type}</span>
                        <span className="text-muted-foreground">{e.actor_name} · {formatDateTime(e.created_at)}</span>
                      </div>
                      {e.note && <p className="mt-0.5 text-muted-foreground">{e.note}</p>}
                    </div>
                  ))}
                </div>
              </div>

              {detail.linked_tickets.length > 0 && (
                <>
                  <Separator />
                  <div>
                    <p className="mb-1.5 text-sm font-medium">Linked tickets</p>
                    {detail.linked_tickets.map((t) => (
                      <div key={t.id} className="flex items-center justify-between rounded border p-2.5 text-xs">
                        <span>{t.ticket_number} · {t.subject}</span>
                        <span className="text-muted-foreground">{t.organization_name}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <DialogFooter>
                <Button variant="outline" onClick={() => setDetail(null)}>Close</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SystemHealth;
