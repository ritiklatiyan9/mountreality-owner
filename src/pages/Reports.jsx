import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  BarChart3, Play, Download, Bookmark, CalendarClock, Loader2, Info,
  Trash2, Pause, PlayCircle, Clock, AlertTriangle,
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { StatCard } from '@/components/StatCard';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Numeric-looking columns are right-aligned and given tabular figures. */
const isNumeric = (v) => typeof v === 'number' || (/^-?\d+(\.\d+)?$/.test(String(v ?? '')) && String(v ?? '') !== '');

const humanise = (k) => k.replace(/_/g, ' ').replace(/\binr\b/i, '(₹)').replace(/\bpct\b/i, '%');

const Reports = () => {
  const { can } = useAuth();
  const [data, setData] = useState({ reports: [], saved_views: [], schedules: [], options: {} });
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [days, setDays] = useState('');
  const [savingView, setSavingView] = useState(false);
  const [viewName, setViewName] = useState('');
  const [scheduling, setScheduling] = useState(false);
  const [schedule, setSchedule] = useState({ cadence: 'weekly', hour_utc: 6, recipients: '' });
  const [saving, setSaving] = useState(false);

  const canExport = can('data.export');

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await api.get('/owner/reports')); }
    catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const run = async (report, params = {}) => {
    setSelected(report);
    setRunning(true);
    setResult(null);
    try {
      setResult(await api.post(`/owner/reports/${report.key}/run`, { params }));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRunning(false);
      load();
    }
  };

  const exportCsv = async () => {
    try {
      const qs = days ? `?days=${days}` : '';
      const res = await fetch(`${import.meta.env.VITE_API_URL || ''}/owner/reports/${selected.key}/export${qs}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('ownerToken')}` },
      });
      if (!res.ok) throw new Error('Export failed');
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url; a.download = `${selected.key}.csv`; a.click();
      URL.revokeObjectURL(url);
      toast.success('Report exported');
    } catch (err) { toast.error(err.message); }
  };

  const saveView = async () => {
    setSaving(true);
    try {
      const d = await api.post(`/owner/reports/${selected.key}/views`, {
        name: viewName, params: days ? { days: Number(days) } : {},
      });
      toast.success(d.message);
      setSavingView(false); setViewName('');
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const createSchedule = async () => {
    setSaving(true);
    try {
      const d = await api.post('/owner/reports/schedules', {
        report_key: selected.key,
        cadence: schedule.cadence,
        hour_utc: Number(schedule.hour_utc),
        recipients: schedule.recipients.split(',').map((s) => s.trim()).filter(Boolean),
      });
      toast.success(d.message);
      setScheduling(false);
      setSchedule({ cadence: 'weekly', hour_utc: 6, recipients: '' });
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const act = async (fn) => {
    try { const d = await fn(); toast.success(d.message); load(); }
    catch (err) { toast.error(err.message); }
  };

  const cols = result?.rows?.length ? Object.keys(result.rows[0]) : [];
  const emailOff = data.options?.email_available === false;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Analytics &amp; Reports</h2>
        <p className="text-sm text-muted-foreground">
          Standard reports, saved views and scheduled delivery.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Every report states its definition, source and whether it is measured by event
          time (when something happened) or processing time (when the row was written).
          Financial reports read the payment ledger, so they reconcile to it.
        </span>
      </div>

      {emailOff && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-800">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>Email is unavailable, so reports cannot be scheduled for delivery.</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={BarChart3} label="Reports" value={data.reports.length} />
          <StatCard icon={Bookmark} label="Saved views" value={data.saved_views.length} tone="success" />
          <StatCard icon={CalendarClock} label="Schedules" value={data.schedules.length}
            hint={`${data.schedules.filter((s) => s.is_active).length} active`} tone="warning" />
          <StatCard icon={Clock} label="Never run" value={data.reports.filter((r) => !r.last_run).length} />
        </div>
      )}

      {/* ---------- Catalogue ---------- */}
      <div className="grid gap-3 lg:grid-cols-2">
        {loading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}

        {data.reports.map((r) => (
          <Card key={r.key} className={cn('border-border/60 transition-colors',
            selected?.key === r.key && 'border-primary/60 bg-primary/[0.03]')}>
            <CardContent className="flex flex-col gap-3 p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold">{r.name}</p>
                  <Badge variant="outline" className="text-[10px]">{r.time_basis} time</Badge>
                  {r.saved_views > 0 && (
                    <Badge variant="secondary" className="text-[10px]">{r.saved_views} view(s)</Badge>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{r.definition}</p>
                <p className="mt-1 font-mono text-[11px] text-muted-foreground">{r.source}</p>
                {r.caveat && (
                  <p className="mt-1 rounded border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-800">{r.caveat}</p>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground">
                  {r.last_run
                    ? `Last run ${formatDateTime(r.last_run.created_at)} · ${r.last_run.row_count} rows · ${r.last_run.duration_ms}ms`
                    : 'Never run'}
                </span>
                <Button size="sm" className="h-8 gap-1.5" onClick={() => run(r)}>
                  <Play className="h-3.5 w-3.5" /> Run
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ---------- Result ---------- */}
      {selected && (
        <Card className="overflow-hidden border-border/60">
          <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0 pb-3">
            <div className="min-w-0">
              <CardTitle className="text-base">{selected.name}</CardTitle>
              <CardDescription>
                {result ? `${result.rows?.length ?? 0} rows · generated ${formatDateTime(result.generated_at)} · ${result.duration_ms}ms` : 'Running…'}
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="flex items-center gap-1.5">
                <Input type="number" placeholder="days" value={days} onChange={(e) => setDays(e.target.value)}
                  className="h-8 w-20" title="Period in days (reports that accept one)" />
                <Button size="sm" variant="outline" className="h-8"
                  onClick={() => run(selected, days ? { days: Number(days) } : {})}>
                  Re-run
                </Button>
              </div>
              <Button size="sm" variant="outline" className="h-8 gap-1.5" disabled={!canExport || !result} onClick={exportCsv}>
                <Download className="h-3.5 w-3.5" /> Export
              </Button>
              <Button size="sm" variant="outline" className="h-8 gap-1.5" disabled={!result} onClick={() => setSavingView(true)}>
                <Bookmark className="h-3.5 w-3.5" /> Save view
              </Button>
              <Button size="sm" variant="outline" className="h-8 gap-1.5" disabled={emailOff} onClick={() => setScheduling(true)}>
                <CalendarClock className="h-3.5 w-3.5" /> Schedule
              </Button>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {running ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full rounded" />)}
              </div>
            ) : !result ? null : (
              <>
                {result.totals && (
                  <div className="flex flex-wrap gap-4 border-b bg-muted/30 px-4 py-3">
                    {Object.entries(result.totals).map(([k, v]) => (
                      <div key={k}>
                        <p className="text-[11px] capitalize text-muted-foreground">{humanise(k)}</p>
                        <p className="text-sm font-semibold tabular-nums">{v ?? '—'}</p>
                      </div>
                    ))}
                  </div>
                )}

                {result.rows?.length === 0 ? (
                  <p className="py-12 text-center text-sm text-muted-foreground">
                    No rows for this period.
                  </p>
                ) : (
                  <div className="max-h-[480px] overflow-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          {cols.map((c, i) => (
                            <TableHead key={c} className={cn('py-3 capitalize', i === 0 && 'pl-4',
                              isNumeric(result.rows[0][c]) && 'text-right')}>
                              {humanise(c)}
                            </TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {result.rows.map((row, ri) => (
                          <TableRow key={ri}>
                            {cols.map((c, i) => (
                              <TableCell key={c} className={cn('py-2.5 text-sm', i === 0 && 'pl-4 font-medium',
                                isNumeric(row[c]) && 'text-right tabular-nums')}>
                                {row[c] === null || row[c] === undefined
                                  ? <span className="text-muted-foreground/60">—</span>
                                  : typeof row[c] === 'boolean' ? String(row[c])
                                    : String(row[c]).length > 40 ? String(row[c]).slice(0, 40) + '…'
                                      : String(row[c])}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}

                <div className="border-t bg-muted/20 px-4 py-2.5 text-[11px] text-muted-foreground">
                  <span className="font-medium">Definition:</span> {result.definition}
                  {' · '}<span className="font-medium">Source:</span> {result.source}
                  {' · '}measured by {result.time_basis} time
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* ---------- Saved views ---------- */}
      {data.saved_views.length > 0 && (
        <Card className="border-border/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Saved views</CardTitle>
            <CardDescription>Stored parameter sets you can re-run.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {data.saved_views.map((v) => {
              const report = data.reports.find((r) => r.key === v.report_key);
              return (
                <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium">{v.name}</p>
                    <p className="text-muted-foreground">
                      {report?.name || v.report_key}
                      {Object.keys(v.params || {}).length ? ` · ${JSON.stringify(v.params)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="ghost" className="h-7"
                      disabled={!report} onClick={() => report && run(report, v.params)}>
                      Run
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive"
                      onClick={() => act(() => api.delete(`/owner/reports/views/${v.id}`))}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* ---------- Schedules ---------- */}
      {data.schedules.length > 0 && (
        <Card className="border-border/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Scheduled delivery</CardTitle>
            <CardDescription>Sent by email on the cadence below, in UTC.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {data.schedules.map((s) => {
              const report = data.reports.find((r) => r.key === s.report_key);
              return (
                <div key={s.id} className={cn('flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5 text-xs',
                  !s.is_active && 'opacity-60')}>
                  <div className="min-w-0">
                    <p className="font-medium">
                      {report?.name || s.report_key}
                      {!s.is_active && <Badge variant="outline" className="ml-1.5 text-[10px]">Paused</Badge>}
                    </p>
                    <p className="text-muted-foreground">
                      {s.cadence} at {String(s.hour_utc).padStart(2, '0')}:00 UTC ·
                      {' '}{(s.recipients || []).length} recipient(s) ·
                      {' '}next {formatDateTime(s.next_run_at)}
                      {s.last_run_at ? ` · last ${formatDateTime(s.last_run_at)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="ghost" className="h-7 gap-1"
                      onClick={() => act(() => api.patch(`/owner/reports/schedules/${s.id}`, { is_active: !s.is_active }))}>
                      {s.is_active ? <><Pause className="h-3.5 w-3.5" /> Pause</> : <><PlayCircle className="h-3.5 w-3.5" /> Resume</>}
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive"
                      onClick={() => act(() => api.delete(`/owner/reports/schedules/${s.id}`))}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* ---------- Save view ---------- */}
      <Dialog open={savingView} onOpenChange={setSavingView}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save this view</DialogTitle>
            <DialogDescription>{selected?.name}{days ? ` · last ${days} days` : ''}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Name</Label>
            <Input value={viewName} onChange={(e) => setViewName(e.target.value)} placeholder="Last 30 days" autoFocus />
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setSavingView(false)} disabled={saving}>Cancel</Button>
            <Button disabled={saving || !viewName.trim()} onClick={saveView}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------- Schedule ---------- */}
      <Dialog open={scheduling} onOpenChange={setScheduling}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Schedule delivery</DialogTitle>
            <DialogDescription>{selected?.name} — emailed with a CSV attachment.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Cadence</Label>
                <Select value={schedule.cadence} onValueChange={(v) => setSchedule((s) => ({ ...s, cadence: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(data.options.cadences || ['daily', 'weekly', 'monthly']).map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Hour (UTC)</Label>
                <Input type="number" min="0" max="23" value={schedule.hour_utc}
                  onChange={(e) => setSchedule((s) => ({ ...s, hour_utc: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Recipients</Label>
              <Input value={schedule.recipients} placeholder="a@example.com, b@example.com"
                onChange={(e) => setSchedule((s) => ({ ...s, recipients: e.target.value }))} />
              <p className="text-xs text-muted-foreground">Comma-separated email addresses.</p>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setScheduling(false)} disabled={saving}>Cancel</Button>
            <Button disabled={saving || !schedule.recipients.trim()} onClick={createSchedule}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Schedule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Reports;
