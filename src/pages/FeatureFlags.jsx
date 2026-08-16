import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Flag, Plus, Loader2, ShieldAlert, Archive, AlertTriangle, Users,
  Info, History, Power,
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { StatCard } from '@/components/StatCard';
import { formatDateTime, formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

const FeatureFlags = () => {
  const { can, user } = useAuth();
  const [data, setData] = useState({ flags: [], summary: {}, options: {} });
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ flag_type: 'boolean', rollout_percentage: 0 });
  const [detail, setDetail] = useState(null);
  const [saving, setSaving] = useState(false);

  const canPublish = can('feature_flag.publish');
  const opts = data.options || {};

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await api.get('/owner/flags')); }
    catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const openDetail = async (key) => {
    try {
      const [ev, hist] = await Promise.all([
        api.get(`/owner/flags/${key}/evaluate`),
        api.get(`/owner/flags/${key}/history`),
      ]);
      setDetail({ ...ev, changes: hist.changes });
    } catch (err) { toast.error(err.message); }
  };

  const act = async (fn, successMsg) => {
    setSaving(true);
    try {
      const d = await fn();
      toast.success(successMsg || d.message);
      if (detail) await openDetail(detail.flag.key);
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const withReason = (prompt, fn) => {
    const r = window.prompt(prompt);
    if (!r?.trim()) return;
    act(() => fn(r));
  };

  const create = async () => {
    setSaving(true);
    try {
      const d = await api.post('/owner/flags', {
        ...form,
        owner_user_id: Number(form.owner_user_id || user?.id),
        rollout_percentage: Number(form.rollout_percentage || 0),
      });
      toast.success(d.message);
      setCreating(false);
      setForm({ flag_type: 'boolean', rollout_percentage: 0 });
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const s = data.summary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Feature Flags</h2>
          <p className="text-sm text-muted-foreground">
            Control what ships, to whom, with a kill switch for anything risky.
          </p>
        </div>
        <Button size="sm" className="gap-1.5" disabled={!canPublish} onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" /> New flag
        </Button>
      </div>

      <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Percentage rollouts are deterministic: an organisation's bucket is derived from
          the flag key and its id, so raising the percentage only ever adds organisations —
          nobody flickers in and out. Flags are separate from plan entitlements, which
          govern what a customer has paid for.
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={Flag} label="Flags" value={s.total || 0} hint={`${s.active || 0} active`} />
          <StatCard icon={Power} label="Enabled" value={s.enabled || 0} tone="success" />
          <StatCard icon={ShieldAlert} label="Killed" value={s.killed || 0} tone="danger" />
          <StatCard icon={AlertTriangle} label="Review overdue" value={s.review_overdue || 0} tone="warning" />
        </div>
      )}

      <div className="space-y-2">
        {loading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}

        {!loading && data.flags.length === 0 && (
          <Card className="border-border/60">
            <CardContent className="py-16 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                <Flag className="h-6 w-6 text-muted-foreground/60" />
              </div>
              <p className="mt-3 text-sm font-medium">No feature flags</p>
              <p className="mt-1 text-sm text-muted-foreground">Create one to stage a rollout.</p>
            </CardContent>
          </Card>
        )}

        {data.flags.map((f) => (
          <Card key={f.key} className={cn('border-border/60',
            f.killed && 'border-red-200 bg-red-50/40',
            f.status === 'retired' && 'opacity-60')}>
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="text-sm font-semibold">{f.key}</code>
                  <Badge variant="secondary" className="text-[10px]">{f.flag_type}</Badge>
                  {f.killed && <Badge variant="outline" className="border-red-200 bg-red-50 text-[10px] text-red-700">KILLED</Badge>}
                  {f.status === 'retired' && <Badge variant="outline" className="text-[10px]">Retired</Badge>}
                  {!f.killed && f.status === 'active' && (
                    <Badge variant="outline" className={cn('text-[10px]',
                      f.enabled ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-50 text-slate-600')}>
                      {f.enabled ? 'On' : 'Off'}
                    </Badge>
                  )}
                  {f.flag_type === 'percentage' && (
                    <Badge variant="outline" className="text-[10px]">{f.rollout_percentage}%</Badge>
                  )}
                  {f.review_overdue && (
                    <Badge variant="outline" className="border-amber-200 bg-amber-50 text-[10px] text-amber-700">Review overdue</Badge>
                  )}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{f.description}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Owner {f.owner_name} · review by {formatDate(f.review_by)}
                  {f.depends_on ? ` · depends on ${f.depends_on}` : ''}
                </p>
                {f.kill_reason && <p className="mt-1 text-xs text-red-700">Killed: {f.kill_reason}</p>}
              </div>

              <div className="flex shrink-0 flex-wrap gap-1.5">
                <Button variant="ghost" size="sm" className="h-8" onClick={() => openDetail(f.key)}>Details</Button>
                {f.status === 'active' && !f.killed && (
                  <Button variant="outline" size="sm" className="h-8" disabled={!canPublish}
                    onClick={() => withReason(`${f.enabled ? 'Disable' : 'Enable'} "${f.key}"?\n\nReason:`,
                      (r) => api.patch(`/owner/flags/${f.key}`, { enabled: !f.enabled, reason: r }))}>
                    {f.enabled ? 'Disable' : 'Enable'}
                  </Button>
                )}
                {f.status === 'active' && (
                  <Button variant={f.killed ? 'outline' : 'destructive'} size="sm" className="h-8 gap-1"
                    disabled={!canPublish}
                    onClick={() => withReason(`${f.killed ? 'Clear the kill switch on' : 'KILL'} "${f.key}"?\n\nReason:`,
                      (r) => api.post(`/owner/flags/${f.key}/kill`, { kill: !f.killed, reason: r }))}>
                    <ShieldAlert className="h-3.5 w-3.5" /> {f.killed ? 'Restore' : 'Kill'}
                  </Button>
                )}
                {f.status === 'active' && (
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" disabled={!canPublish}
                    onClick={() => withReason(`Retire "${f.key}"?\n\nReason:`,
                      (r) => api.post(`/owner/flags/${f.key}/retire`, { reason: r }))}>
                    <Archive className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ---------- Create ---------- */}
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New feature flag</DialogTitle>
            <DialogDescription>Created disabled — nothing ships until you turn it on.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Key</Label>
                <Input placeholder="new_checkout" value={form.key || ''}
                  onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Type</Label>
                <Select value={form.flag_type} onValueChange={(v) => setForm((f) => ({ ...f, flag_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(opts.types || []).map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={form.description || ''} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Review by</Label>
                <Input type="date" value={form.review_by || ''}
                  onChange={(e) => setForm((f) => ({ ...f, review_by: e.target.value }))} />
              </div>
              {form.flag_type === 'percentage' && (
                <div className="space-y-2">
                  <Label>Rollout %</Label>
                  <Input type="number" min="0" max="100" value={form.rollout_percentage}
                    onChange={(e) => setForm((f) => ({ ...f, rollout_percentage: e.target.value }))} />
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Owner defaults to you. Every flag needs an owner and a review date.
            </p>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setCreating(false)} disabled={saving}>Cancel</Button>
            <Button disabled={saving || !form.key || !form.description || !form.review_by} onClick={create}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Create flag
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------- Detail ---------- */}
      <Dialog open={Boolean(detail)} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="font-mono text-base">{detail.flag.key}</DialogTitle>
                <DialogDescription>{detail.flag.description}</DialogDescription>
              </DialogHeader>

              {detail.dependency_off && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  Off for everyone because its dependency <code>{detail.dependency_off}</code> is off.
                </div>
              )}

              <div>
                <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                  <Users className="h-3.5 w-3.5" /> Resolves for {detail.enabled_count} of {detail.total} organisations
                </p>
                <div className="space-y-1">
                  {detail.results.map((r) => (
                    <div key={r.organization_id} className="flex items-center justify-between rounded border p-2.5 text-xs">
                      <span className="truncate">
                        {r.organization}
                        {r.plan && <span className="ml-1.5 text-muted-foreground">· {r.plan}</span>}
                      </span>
                      <span className="flex items-center gap-2">
                        {r.bucket !== undefined && (
                          <span className="font-mono text-muted-foreground">bucket {r.bucket}</span>
                        )}
                        <Badge variant="outline" className={cn('text-[10px]',
                          r.enabled ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-50 text-slate-600')}>
                          {r.enabled ? 'on' : r.reason}
                        </Badge>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {detail.changes?.length > 0 && (
                <>
                  <Separator />
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                      <History className="h-3.5 w-3.5" /> Change history
                    </p>
                    <div className="max-h-56 space-y-1 overflow-y-auto">
                      {detail.changes.map((c) => (
                        <div key={c.id} className="rounded border p-2.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-medium capitalize">{c.change_type}</span>
                            <span className="text-muted-foreground">{c.actor_name} · {formatDateTime(c.created_at)}</span>
                          </div>
                          <p className="mt-0.5 text-muted-foreground">{c.reason}</p>
                        </div>
                      ))}
                    </div>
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

export default FeatureFlags;
