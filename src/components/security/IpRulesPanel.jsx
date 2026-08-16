import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Globe, Plus, ShieldCheck, ShieldOff, TriangleAlert, Power } from 'lucide-react';
import { api } from '@/api/client';
import { useReauth } from '@/context/ReauthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { formatDateTime } from '@/lib/format';

/**
 * Owner-panel IP allowlist (spec §15).
 *
 * The dangerous action here is adding the first rule, because that is the moment
 * enforcement switches on. So the caller's own address is shown prominently, and the
 * add form pre-fills with it — the server refuses a rule set that would exclude the
 * caller, but the interface should make the safe choice the obvious one rather than
 * relying on the refusal.
 */
const IpRulesPanel = ({ canManage }) => {
  const { elevated } = useReauth();
  const [data, setData] = useState({ rules: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ cidr: '', label: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await api.get('/owner/security/ip-rules')); }
    catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => {
    // Default to this administrator's own address: the one value guaranteed not to
    // lock them out.
    setForm({ cidr: data.your_ip || '', label: '' });
    setAdding(true);
  };

  const add = async () => {
    setSaving(true);
    try {
      const d = await elevated(() => api.post('/owner/security/ip-rules', form));
      toast.success(d.message);
      setAdding(false);
      load();
    } catch (err) { toast.error(err.message, { duration: 8000 }); }
    finally { setSaving(false); }
  };

  const toggle = async (rule) => {
    setSaving(true);
    try {
      const d = await elevated(() => api.patch(`/owner/security/ip-rules/${rule.id}`, { is_active: !rule.is_active }));
      toast.success(d.message);
      load();
    } catch (err) { toast.error(err.message, { duration: 8000 }); }
    finally { setSaving(false); }
  };

  if (loading) {
    return <div className="space-y-2 p-4">
      {Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
    </div>;
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/20 px-4 py-3">
        <div className="flex items-center gap-2">
          {data.enforced
            ? <Badge variant="outline" className="gap-1 border-emerald-200 bg-emerald-50 text-[11px] text-emerald-700">
                <ShieldCheck className="h-3 w-3" /> Enforcement ON
              </Badge>
            : <Badge variant="outline" className="gap-1 text-[11px] text-muted-foreground">
                <ShieldOff className="h-3 w-3" /> Enforcement OFF
              </Badge>}
          <span className="text-xs text-muted-foreground">
            Your address: <code className="font-mono">{data.your_ip}</code>
          </span>
        </div>
        <Button size="sm" className="h-8 gap-1.5" disabled={!canManage} onClick={openAdd}>
          <Plus className="h-3.5 w-3.5" /> Add range
        </Button>
      </div>

      {data.proxy_warning && (
        <div className="flex items-start gap-2 border-b border-amber-200 bg-amber-50/60 px-4 py-2.5 text-xs text-amber-800">
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{data.proxy_warning}</span>
        </div>
      )}

      <p className="border-b bg-muted/10 px-4 py-2 text-[11px] text-muted-foreground">{data.note}</p>

      {data.rules.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
          <Globe className="h-7 w-7 text-muted-foreground/50" />
          <p className="text-sm font-medium">No IP restrictions</p>
          <p className="max-w-sm text-xs text-muted-foreground">
            The owner panel is reachable from any address. Adding the first active range
            restricts it to that range only — so add one covering your own address first.
          </p>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="py-3 pl-4">Range</TableHead>
              <TableHead className="py-3">Label</TableHead>
              <TableHead className="py-3">Last matched</TableHead>
              <TableHead className="py-3">State</TableHead>
              <TableHead className="py-3 pr-4 text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.rules.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="py-3 pl-4 font-mono text-sm">{r.cidr}</TableCell>
                <TableCell className="py-3 text-sm text-muted-foreground">{r.label || '—'}</TableCell>
                <TableCell className="py-3 text-xs text-muted-foreground">
                  {r.last_matched_at
                    ? <>{formatDateTime(r.last_matched_at)} · {r.match_count} requests</>
                    : 'Never'}
                </TableCell>
                <TableCell className="py-3">
                  {r.is_active
                    ? <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[11px] text-emerald-700">Active</Badge>
                    : <Badge variant="outline" className="text-[11px] text-muted-foreground">Inactive</Badge>}
                </TableCell>
                <TableCell className="py-3 pr-4 text-right">
                  <Button variant="outline" size="sm" className="h-8 gap-1"
                    disabled={!canManage || saving} onClick={() => toggle(r)}>
                    <Power className="h-3.5 w-3.5" /> {r.is_active ? 'Disable' : 'Enable'}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={adding} onOpenChange={(o) => !o && setAdding(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add an allowed range</DialogTitle>
            <DialogDescription>
              {data.enforced
                ? 'This range will be allowed in addition to the existing active rules.'
                : 'This is the first rule, so adding it turns enforcement ON — only this range will be able to reach the owner panel.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Address or CIDR range</Label>
              <Input value={form.cidr} className="font-mono"
                onChange={(e) => setForm((f) => ({ ...f, cidr: e.target.value }))}
                placeholder="203.0.113.0/24" />
              <p className="text-xs text-muted-foreground">
                A single address (<code>203.0.113.5</code>), a range (<code>203.0.113.0/24</code>),
                or a plain IPv6 address. Your address is <code className="font-mono">{data.your_ip}</code>.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Label <span className="text-muted-foreground">(optional)</span></Label>
              <Input value={form.label} placeholder="e.g. Head office"
                onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} />
            </div>
            {form.cidr && form.cidr !== data.your_ip && !data.enforced && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-800">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  This does not look like your own address. If it does not cover
                  {' '}<code className="font-mono">{data.your_ip}</code>, the request will be refused
                  rather than locking you out.
                </span>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdding(false)} disabled={saving}>Cancel</Button>
            <Button onClick={add} disabled={saving || !form.cidr.trim()}>
              {saving ? 'Adding…' : 'Add range'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default IpRulesPanel;
