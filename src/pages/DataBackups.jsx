import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Database, Download, Trash2, ShieldCheck, Loader2, AlertTriangle, Info,
  HardDrive, CheckCircle2, XCircle, Clock,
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
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { StatCard } from '@/components/StatCard';
import { formatDateTime, formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

const DELETION_META = {
  requested: { label: 'Requested', pill: 'border-amber-200 bg-amber-50 text-amber-700' },
  approved:  { label: 'Approved',  pill: 'border-indigo-200 bg-indigo-50 text-indigo-700' },
  executed:  { label: 'Executed',  pill: 'border-red-200 bg-red-50 text-red-700' },
  cancelled: { label: 'Cancelled', pill: 'border-slate-200 bg-slate-50 text-slate-600' },
};

const DataBackups = () => {
  const { can } = useAuth();
  const [data, setData] = useState({ exports: [], deletion_requests: [], backup_verifications: [], backup_posture: {}, summary: {} });
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exportOrg, setExportOrg] = useState('');
  const [dryRun, setDryRun] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [vForm, setVForm] = useState({ environment: 'staging', outcome: 'passed' });
  const [saving, setSaving] = useState(false);

  const canExport = can('data.export');
  const canDelete = can('data.delete');
  const canRestore = can('data.restore');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [d, o] = await Promise.all([api.get('/owner/data'), api.get('/owner/organizations')]);
      setData(d);
      setOrgs(o.organizations);
    } catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const runExport = async () => {
    if (!exportOrg) return;
    setSaving(true);
    try {
      const d = await api.post('/owner/data/exports', { organization_id: Number(exportOrg) });
      toast.success(d.message, { description: `${Object.values(d.row_counts).reduce((a, b) => a + b, 0)} rows` });
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const download = async (id) => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || ''}/owner/data/exports/${id}/download`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('ownerToken')}` },
      });
      if (!res.ok) throw new Error('Download failed');
      const digest = res.headers.get('X-Export-SHA256');
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url; a.download = `export-${id}.json`; a.click();
      URL.revokeObjectURL(url);
      toast.success('Export downloaded', { description: `SHA-256 ${digest?.slice(0, 16)}…` });
    } catch (err) { toast.error(err.message); }
  };

  const act = async (fn) => {
    try { const d = await fn(); toast.success(d.message); load(); }
    catch (err) { toast.error(err.message); }
  };

  const withReason = (prompt, fn) => {
    const r = window.prompt(prompt);
    if (!r?.trim()) return;
    act(() => fn(r));
  };

  const requestDeletion = () => {
    const orgId = window.prompt('Organisation ID to schedule for deletion:');
    if (!orgId) return;
    const reason = window.prompt('Reason (required):');
    if (!reason?.trim()) return;
    act(() => api.post('/owner/data/deletions', { organization_id: Number(orgId), reason, retention_days: 30 }));
  };

  const showDryRun = async (id) => {
    try { setDryRun(await api.post(`/owner/data/deletions/${id}/execute`, {})); }
    catch (err) { toast.error(err.message); }
  };

  const recordVerification = async () => {
    setSaving(true);
    try {
      const d = await api.post('/owner/data/backups/verify', vForm);
      toast.success(d.message);
      setVerifying(false);
      setVForm({ environment: 'staging', outcome: 'passed' });
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const posture = data.backup_posture || {};
  const s = data.summary || {};

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Data &amp; Backups</h2>
        <p className="text-sm text-muted-foreground">
          Exports, retention-aware deletion and restore verification.
        </p>
      </div>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          <span className="font-medium">Backups are provider-operated.</span> This database runs on
          managed Postgres; snapshots and point-in-time recovery belong to the provider and cannot be
          scheduled or inspected from here. What this page owns is exports, deletions, and a record of
          the restore verifications you perform.
        </AlertDescription>
      </Alert>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={HardDrive} label="Backup health"
            value={posture.never_verified ? 'Unverified' : posture.healthy ? 'Verified' : 'Stale'}
            hint={posture.last_verification_age_days != null ? `${posture.last_verification_age_days}d ago` : 'never tested'}
            tone={posture.healthy ? 'success' : 'danger'} />
          <StatCard icon={Download} label="Exports" value={s.exports || 0} />
          <StatCard icon={Trash2} label="Pending deletions" value={s.pending_deletions || 0} tone="warning" />
          <StatCard icon={ShieldCheck} label="Verifications" value={s.verifications || 0} />
        </div>
      )}

      {!loading && posture.never_verified && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-800">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            No restore has ever been verified. A backup you have not restored from is a backup you do
            not have — run a restore into staging and record the result below.
          </span>
        </div>
      )}

      {/* ---------- Exports ---------- */}
      <Card className="border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Organisation exports</CardTitle>
          <CardDescription>A full JSON snapshot of one tenant's data, with a SHA-256 digest.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[220px] space-y-2">
              <Label className="text-xs">Organisation</Label>
              <Select value={exportOrg} onValueChange={setExportOrg}>
                <SelectTrigger><SelectValue placeholder="Select an organisation" /></SelectTrigger>
                <SelectContent>
                  {orgs.map((o) => <SelectItem key={o.id} value={String(o.id)}>{o.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button size="sm" disabled={!canExport || !exportOrg || saving} onClick={runExport}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Export
            </Button>
          </div>

          {data.exports.length > 0 && (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-2">Organisation</TableHead>
                    <TableHead className="py-2">Rows</TableHead>
                    <TableHead className="py-2">Size</TableHead>
                    <TableHead className="py-2">Requested</TableHead>
                    <TableHead className="py-2 text-right" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.exports.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="py-2 text-sm">{e.organization_name}</TableCell>
                      <TableCell className="py-2 text-sm tabular-nums">
                        {Object.values(e.row_counts || {}).reduce((a, b) => a + b, 0)}
                      </TableCell>
                      <TableCell className="py-2 text-sm tabular-nums">
                        {e.byte_size ? `${Math.round(e.byte_size / 1024)} KB` : '—'}
                      </TableCell>
                      <TableCell className="py-2 text-xs text-muted-foreground">
                        {e.requested_by_name} · {formatDateTime(e.requested_at)}
                      </TableCell>
                      <TableCell className="py-2 text-right">
                        <Button variant="outline" size="sm" className="h-8 gap-1.5"
                          disabled={!canExport || e.status !== 'completed'} onClick={() => download(e.id)}>
                          <Download className="h-3.5 w-3.5" /> Download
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

      {/* ---------- Deletions ---------- */}
      <Card className="border-border/60">
        <CardHeader className="flex-row items-start justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="text-base">Deletion requests</CardTitle>
            <CardDescription>
              Retention hold, then approval, then execution. Billing and audit records are never removed.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" disabled={!canDelete} onClick={requestDeletion}>
            <Trash2 className="h-3.5 w-3.5" /> Request
          </Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {data.deletion_requests.length === 0 && (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No deletion requests.
            </p>
          )}
          {data.deletion_requests.map((d) => {
            const m = DELETION_META[d.status] || DELETION_META.requested;
            const holdActive = new Date(d.eligible_at).getTime() > Date.now();
            return (
              <div key={d.id} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{d.organization_name}</p>
                    <Badge variant="outline" className={cn('text-[11px]', m.pill)}>{m.label}</Badge>
                    {holdActive && d.status !== 'executed' && d.status !== 'cancelled' && (
                      <Badge variant="outline" className="border-slate-200 bg-slate-50 text-[10px] text-slate-600">
                        <Clock className="mr-1 h-3 w-3" /> hold until {formatDate(d.eligible_at)}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{d.reason}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Requested by {d.requested_by_name}
                    {d.approved_by_name ? ` · approved by ${d.approved_by_name}` : ''}
                  </p>
                  {d.deleted_counts && (
                    <p className="mt-1 text-[11px] text-red-700">
                      Deleted {Object.values(d.deleted_counts).reduce((a, b) => a + b, 0)} rows ·
                      preserved {Object.values(d.preserved_counts || {}).reduce((a, b) => a + b, 0)}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap gap-1.5">
                  {['requested', 'approved'].includes(d.status) && (
                    <>
                      <Button variant="ghost" size="sm" className="h-8" onClick={() => showDryRun(d.id)}>Dry run</Button>
                      {d.status === 'requested' && (
                        <Button variant="outline" size="sm" className="h-8" disabled={!canDelete}
                          onClick={() => withReason('Approve this deletion?\n\nReason:',
                            (r) => api.post(`/owner/data/deletions/${d.id}/approve`, { reason: r }))}>
                          Approve
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" className="h-8 text-muted-foreground" disabled={!canDelete}
                        onClick={() => withReason('Cancel this deletion?\n\nReason:',
                          (r) => api.post(`/owner/data/deletions/${d.id}/cancel`, { reason: r }))}>
                        Cancel
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* ---------- Verifications ---------- */}
      <Card className="border-border/60">
        <CardHeader className="flex-row items-start justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="text-base">Restore verifications</CardTitle>
            <CardDescription>A backup is not healthy until a restore from it has succeeded.</CardDescription>
          </div>
          <Button variant="outline" size="sm" disabled={!canRestore} onClick={() => setVerifying(true)}>
            <ShieldCheck className="h-3.5 w-3.5" /> Record
          </Button>
        </CardHeader>
        <CardContent className="space-y-1.5">
          {data.backup_verifications.length === 0 && (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No verification has been recorded.
            </p>
          )}
          {data.backup_verifications.map((v) => (
            <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-xs">
              <div className="flex items-center gap-2">
                {v.outcome === 'passed'
                  ? <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  : <XCircle className="h-4 w-4 text-red-600" />}
                <div>
                  <p className="font-medium">
                    Restore point {formatDate(v.restore_point)} → {v.environment}
                  </p>
                  {v.notes && <p className="text-muted-foreground">{v.notes}</p>}
                </div>
              </div>
              <span className="text-muted-foreground">{v.verified_by_name} · {formatDateTime(v.verified_at)}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* ---------- Dry run ---------- */}
      <Dialog open={Boolean(dryRun)} onOpenChange={(o) => !o && setDryRun(null)}>
        <DialogContent className="sm:max-w-md">
          {dryRun && (
            <>
              <DialogHeader>
                <DialogTitle>Dry run — {dryRun.organization}</DialogTitle>
                <DialogDescription>Nothing has been changed.</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs">
                  <p className="font-medium text-red-800">Would delete</p>
                  <ul className="mt-1 space-y-0.5 text-red-700">
                    {Object.entries(dryRun.would_delete).map(([k, v]) => <li key={k}>{k}: {v}</li>)}
                  </ul>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs">
                  <p className="font-medium text-emerald-800">Would preserve</p>
                  <ul className="mt-1 space-y-0.5 text-emerald-700">
                    {Object.entries(dryRun.would_preserve).map(([k, v]) => <li key={k}>{k}: {v}</li>)}
                  </ul>
                </div>
                <p className="text-xs text-muted-foreground">{dryRun.note}</p>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDryRun(null)}>Close</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ---------- Record verification ---------- */}
      <Dialog open={verifying} onOpenChange={setVerifying}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record a restore verification</DialogTitle>
            <DialogDescription>Log the outcome of a restore you actually performed.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Restore point</Label>
              <Input type="date" value={vForm.restore_point || ''}
                onChange={(e) => setVForm((f) => ({ ...f, restore_point: e.target.value }))} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Environment</Label>
                <Select value={vForm.environment} onValueChange={(v) => setVForm((f) => ({ ...f, environment: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="staging">Staging</SelectItem>
                    <SelectItem value="sandbox">Sandbox</SelectItem>
                    <SelectItem value="production">Production</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Outcome</Label>
                <Select value={vForm.outcome} onValueChange={(v) => setVForm((f) => ({ ...f, outcome: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="passed">Passed</SelectItem>
                    <SelectItem value="failed">Failed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Input value={vForm.notes || ''} onChange={(e) => setVForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Row counts matched, app booted clean…" />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setVerifying(false)} disabled={saving}>Cancel</Button>
            <Button disabled={saving || !vForm.restore_point} onClick={recordVerification}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Record
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DataBackups;
