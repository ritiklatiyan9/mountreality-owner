import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { KeyRound, Plus, Copy, Check, Ban, TriangleAlert } from 'lucide-react';
import { api } from '@/api/client';
import { useReauth } from '@/context/ReauthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * API keys (spec §15).
 *
 * The created key is shown once and never again — the server keeps only a hash. That
 * makes the reveal dialog the single point at which the customer can capture it, so it
 * is deliberately hard to dismiss by accident and says plainly what is about to be lost.
 */
const ApiKeysPanel = ({ canManage }) => {
  const { elevated } = useReauth();
  const [data, setData] = useState({ keys: [], scopes: [], summary: {} });
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ organization_id: '', name: '', scopes: [] });
  const [saving, setSaving] = useState(false);
  const [revealed, setRevealed] = useState(null);
  const [copied, setCopied] = useState(false);
  const [revoking, setRevoking] = useState(null);
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await api.get('/owner/security/api-keys')); }
    catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = async () => {
    setForm({ organization_id: '', name: '', scopes: [] });
    setCreating(true);
    if (!orgs.length) {
      try {
        const { organizations } = await api.get('/owner/organizations');
        setOrgs(organizations || []);
      } catch (err) { toast.error(err.message); }
    }
  };

  const create = async () => {
    setSaving(true);
    try {
      const d = await elevated(() => api.post('/owner/security/api-keys', {
        organization_id: Number(form.organization_id),
        name: form.name,
        scopes: form.scopes,
      }));
      setCreating(false);
      setRevealed(d);
      setCopied(false);
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(revealed.secret);
      setCopied(true);
      toast.success('Key copied to clipboard');
    } catch {
      toast.error('Could not copy — select the key and copy it manually');
    }
  };

  const revoke = async () => {
    if (!reason.trim()) { toast.error('A reason is required'); return; }
    setSaving(true);
    try {
      const d = await elevated(() => api.delete(`/owner/security/api-keys/${revoking.id}`, { reason }));
      toast.success(d.message);
      setRevoking(null);
      setReason('');
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const toggleScope = (key) => setForm((f) => ({
    ...f,
    scopes: f.scopes.includes(key) ? f.scopes.filter((s) => s !== key) : [...f.scopes, key],
  }));

  // NOTE: no early return for `loading`. Creating a key triggers a reload, and an early
  // return would unmount this whole subtree — including the reveal dialog, which is the
  // only place the key is ever shown. That silently destroyed the key the user had just
  // created. The skeleton therefore replaces the list only, and the dialogs below stay
  // mounted throughout.
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/20 px-4 py-3">
        <p className="text-xs text-muted-foreground">
          {data.summary.live || 0} live · {data.summary.revoked || 0} revoked
          {data.summary.never_used ? ` · ${data.summary.never_used} never used` : ''}
        </p>
        <Button size="sm" className="h-8 gap-1.5" disabled={!canManage} onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" /> New key
        </Button>
      </div>

      {data.note && (
        <p className="border-b bg-muted/10 px-4 py-2 text-[11px] text-muted-foreground">{data.note}</p>
      )}

      {loading ? (
        <div className="space-y-2 p-4">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
        </div>
      ) : data.keys.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
          <KeyRound className="h-7 w-7 text-muted-foreground/50" />
          <p className="text-sm font-medium">No API keys yet</p>
          <p className="max-w-sm text-xs text-muted-foreground">
            A key lets an organisation call the platform API without a user session.
            The full key is shown once at creation and cannot be recovered afterwards.
          </p>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="py-3 pl-4">Key</TableHead>
              <TableHead className="py-3">Organisation</TableHead>
              <TableHead className="py-3">Scopes</TableHead>
              <TableHead className="py-3">Last used</TableHead>
              <TableHead className="py-3">State</TableHead>
              <TableHead className="py-3 pr-4 text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.keys.map((k) => (
              <TableRow key={k.id}>
                <TableCell className="py-3 pl-4">
                  <p className="text-sm font-medium">{k.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">{k.key_prefix}…</p>
                </TableCell>
                <TableCell className="py-3 text-sm">{k.organization_name}</TableCell>
                <TableCell className="py-3">
                  <div className="flex flex-wrap gap-1">
                    {(k.scopes || []).length === 0
                      ? <span className="text-xs text-muted-foreground">none</span>
                      : k.scopes.map((s) => (
                        <Badge key={s} variant="secondary" className="text-[10px]">{s}</Badge>))}
                  </div>
                </TableCell>
                <TableCell className="py-3 text-xs text-muted-foreground">
                  {k.last_used_at
                    ? <>{formatDateTime(k.last_used_at)}<br /><span className="font-mono">{k.last_used_ip}</span> · {k.use_count} calls</>
                    : 'Never'}
                </TableCell>
                <TableCell className="py-3">
                  {k.revoked_at
                    ? <Badge variant="outline" className="border-red-200 bg-red-50 text-[11px] text-red-700">Revoked</Badge>
                    : k.is_live
                      ? <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[11px] text-emerald-700">Live</Badge>
                      : <Badge variant="outline" className="border-amber-200 bg-amber-50 text-[11px] text-amber-700">Expired</Badge>}
                </TableCell>
                <TableCell className="py-3 pr-4 text-right">
                  {!k.revoked_at && (
                    <Button variant="outline" size="sm" className="h-8 gap-1" disabled={!canManage}
                      onClick={() => { setReason(''); setRevoking(k); }}>
                      <Ban className="h-3.5 w-3.5" /> Revoke
                    </Button>
                  )}
                  {k.revoked_at && k.revoke_reason && (
                    <span className="text-xs text-muted-foreground">{k.revoke_reason}</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {/* ---------- create ---------- */}
      <Dialog open={creating} onOpenChange={(o) => !o && setCreating(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New API key</DialogTitle>
            <DialogDescription>
              The key will be shown once. Copy it before closing — it cannot be retrieved later.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Organisation</Label>
              <Select value={form.organization_id}
                onValueChange={(v) => setForm((f) => ({ ...f, organization_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Select an organisation" /></SelectTrigger>
                <SelectContent>
                  {orgs.map((o) => (
                    <SelectItem key={o.id} value={String(o.id)}>{o.name}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input value={form.name} placeholder="e.g. Site sync integration"
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              <p className="text-xs text-muted-foreground">
                Used to identify this key later — the key itself will not be visible.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Scopes</Label>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {data.scopes.map((s) => (
                  <button key={s.key} type="button" onClick={() => toggleScope(s.key)}
                    className={cn('rounded-lg border px-3 py-2 text-left text-xs transition-colors',
                      form.scopes.includes(s.key)
                        ? 'border-primary bg-primary/5' : 'hover:bg-accent')}>
                    <span className="font-mono font-medium">{s.key}</span>
                    <span className="block text-muted-foreground">{s.description}</span>
                  </button>
                ))}
              </div>
              {form.scopes.length === 0 && (
                <p className="text-xs text-amber-700">
                  A key with no scopes can authenticate but cannot read or write anything.
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreating(false)} disabled={saving}>Cancel</Button>
            <Button onClick={create} disabled={saving || !form.organization_id || !form.name.trim()}>
              {saving ? 'Creating…' : 'Create key'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------- reveal, once ---------- */}
      <Dialog open={Boolean(revealed)} onOpenChange={(o) => !o && setRevealed(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Copy this key now</DialogTitle>
            <DialogDescription>
              This is the only time the key is shown. Only a hash is stored, so it cannot
              be shown again — if it is lost, revoke it and issue a new one.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-800">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>Treat this like a password. Anyone holding it can act as {revealed?.key?.name}.</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-3">
              <code className="min-w-0 flex-1 break-all font-mono text-xs">{revealed?.secret}</code>
              <Button size="sm" variant={copied ? 'outline' : 'default'} className="h-8 shrink-0 gap-1.5"
                onClick={copyKey}>
                {copied ? <><Check className="h-3.5 w-3.5" /> Copied</> : <><Copy className="h-3.5 w-3.5" /> Copy</>}
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setRevealed(null)} variant={copied ? 'default' : 'outline'}>
              {copied ? 'Done' : 'Close without copying'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------- revoke ---------- */}
      <Dialog open={Boolean(revoking)} onOpenChange={(o) => { if (!o) { setRevoking(null); setReason(''); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke “{revoking?.name}”?</DialogTitle>
            <DialogDescription>
              The key stops working immediately and cannot be restored. Anything using it
              will start failing straight away.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>Reason</Label>
            <Input value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder="Why is this key being revoked?" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRevoking(null); setReason(''); }} disabled={saving}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={revoke} disabled={saving || !reason.trim()}>
              {saving ? 'Revoking…' : 'Revoke key'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ApiKeysPanel;
