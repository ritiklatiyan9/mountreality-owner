import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Megaphone, Plus, Users, Send, Loader2, AlertTriangle, Ban, Eye,
  Mail, Monitor, CheckCircle2, Info,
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
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const STATUS_META = {
  draft:     { label: 'Draft',     pill: 'border-slate-200 bg-slate-50 text-slate-600' },
  scheduled: { label: 'Scheduled', pill: 'border-indigo-200 bg-indigo-50 text-indigo-700' },
  published: { label: 'Published', pill: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  expired:   { label: 'Expired',   pill: 'border-slate-200 bg-slate-50 text-slate-500' },
  cancelled: { label: 'Cancelled', pill: 'border-red-200 bg-red-50 text-red-700' },
};

const Pill = ({ status }) => {
  const m = STATUS_META[status] || STATUS_META.draft;
  return <Badge variant="outline" className={cn('text-[11px] font-medium', m.pill)}>{m.label}</Badge>;
};

const Announcements = () => {
  const { can } = useAuth();
  const [data, setData] = useState({ announcements: [], summary: {}, options: {} });
  const [loading, setLoading] = useState(true);
  const [composing, setComposing] = useState(false);
  const [form, setForm] = useState({ channels: ['in_app'], audience: {} });
  const [preview, setPreview] = useState(null);
  const [publishing, setPublishing] = useState(null);
  const [detail, setDetail] = useState(null);
  const [saving, setSaving] = useState(false);

  const canPublish = can('notification.publish');
  const opts = data.options || {};

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await api.get('/owner/announcements')); }
    catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  /** Recompute the audience whenever the targeting changes. */
  const runPreview = useCallback(async (audience) => {
    try { setPreview(await api.post('/owner/announcements/preview', { audience })); }
    catch (err) { toast.error(err.message); }
  }, []);

  useEffect(() => {
    if (composing) runPreview(form.audience);
  }, [composing, form.audience, runPreview]);

  const setAudience = (patch) => setForm((f) => ({ ...f, audience: { ...f.audience, ...patch } }));

  const toggleChannel = (c) => setForm((f) => ({
    ...f,
    channels: f.channels.includes(c) ? f.channels.filter((x) => x !== c) : [...f.channels, c],
  }));

  const create = async () => {
    setSaving(true);
    try {
      const d = await api.post('/owner/announcements', form);
      toast.success(d.message);
      setComposing(false);
      setForm({ channels: ['in_app'], audience: {} });
      setPreview(null);
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  /** Open the publish confirmation, recomputing the count at that moment. */
  const openPublish = async (a) => {
    try {
      const p = await api.post('/owner/announcements/preview', { audience: a.audience });
      setPublishing({ announcement: a, count: p.recipient_count, by_org: p.by_organization });
    } catch (err) { toast.error(err.message); }
  };

  const doPublish = async () => {
    setSaving(true);
    try {
      const d = await api.post(`/owner/announcements/${publishing.announcement.id}/publish`, {
        confirm: true,
        acknowledged_recipients: publishing.count,
      });
      toast.success(d.message, {
        description: d.email_sent ? `${d.email_sent} email(s) sent, ${d.email_failed} failed` : undefined,
      });
      setPublishing(null);
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const cancel = async (a) => {
    const r = window.prompt(`Cancel "${a.title}"?\n\nReason:`);
    if (!r?.trim()) return;
    try {
      const d = await api.post(`/owner/announcements/${a.id}/cancel`, { reason: r });
      toast.success(d.message);
      load();
    } catch (err) { toast.error(err.message); }
  };

  const s = data.summary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Announcements</h2>
          <p className="text-sm text-muted-foreground">
            Targeted messages to customers, with the recipient count confirmed before sending.
          </p>
        </div>
        <Button size="sm" className="gap-1.5" disabled={!canPublish} onClick={() => setComposing(true)}>
          <Plus className="h-4 w-4" /> New announcement
        </Button>
      </div>

      <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Publishing requires confirming the exact recipient count. If the audience changes
          between preview and send — a tenant signs up, a plan lapses — the send is refused
          so a list is never mailed unseen.
          {opts.unsupported?.length > 0 && (
            <> Targeting by {opts.unsupported.join(' or ')} is not available: the data does not exist.</>
          )}
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={Megaphone} label="Announcements" value={s.total || 0} />
          <StatCard icon={CheckCircle2} label="Published" value={s.by_status?.published || 0} tone="success" />
          <StatCard icon={Eye} label="Drafts" value={s.by_status?.draft || 0} tone="warning" />
          <StatCard icon={Mail} label="Email" value={opts.email_available ? 'Ready' : 'Off'}
            hint={opts.email_available ? 'SMTP configured' : 'SMTP missing'} tone={opts.email_available ? 'success' : 'danger'} />
        </div>
      )}

      <Card className="overflow-hidden border-border/60">
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-3 pl-4">Announcement</TableHead>
                    <TableHead className="py-3">Channels</TableHead>
                    <TableHead className="py-3">Recipients</TableHead>
                    <TableHead className="py-3">Delivery</TableHead>
                    <TableHead className="py-3">Status</TableHead>
                    <TableHead className="py-3 pr-4 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.announcements.length === 0 && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={6} className="py-16 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                          <Megaphone className="h-6 w-6 text-muted-foreground/60" />
                        </div>
                        <p className="mt-3 text-sm font-medium">No announcements</p>
                        <p className="mt-1 text-sm text-muted-foreground">Create one to notify customers.</p>
                      </TableCell>
                    </TableRow>
                  )}

                  {data.announcements.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="py-3 pl-4">
                        <p className="truncate text-sm font-medium">{a.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {a.created_by_name} · {formatDateTime(a.created_at)}
                        </p>
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="flex gap-1">
                          {(a.channels || []).map((c) => (
                            <Badge key={c} variant="secondary" className="text-[10px]">
                              {c === 'email' ? <Mail className="mr-1 h-3 w-3" /> : <Monitor className="mr-1 h-3 w-3" />}
                              {c === 'in_app' ? 'in-app' : c}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="py-3 text-sm tabular-nums">
                        {a.actual_recipients ?? a.estimated_recipients ?? '—'}
                        {a.actual_recipients == null && a.estimated_recipients != null && (
                          <span className="ml-1 text-xs text-muted-foreground">est.</span>
                        )}
                      </TableCell>
                      <TableCell className="py-3 text-xs">
                        {a.deliveries > 0 ? (
                          <span>
                            <span className="text-emerald-600">{a.sent} sent</span>
                            {a.failed > 0 && <span className="text-red-600"> · {a.failed} failed</span>}
                          </span>
                        ) : <span className="text-muted-foreground/60">—</span>}
                      </TableCell>
                      <TableCell className="py-3"><Pill status={a.status} /></TableCell>
                      <TableCell className="py-3 pr-4">
                        <div className="flex justify-end gap-1.5">
                          <Button variant="ghost" size="sm" className="h-8"
                            onClick={async () => { try { setDetail(await api.get(`/owner/announcements/${a.id}`)); } catch (e) { toast.error(e.message); } }}>
                            View
                          </Button>
                          {['draft', 'scheduled'].includes(a.status) && (
                            <>
                              <Button size="sm" className="h-8 gap-1.5" disabled={!canPublish}
                                onClick={() => openPublish(a)}>
                                <Send className="h-3.5 w-3.5" /> Publish
                              </Button>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground"
                                disabled={!canPublish} onClick={() => cancel(a)}>
                                <Ban className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ---------- Compose ---------- */}
      <Dialog open={composing} onOpenChange={(o) => { if (!o) { setComposing(false); setPreview(null); } }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New announcement</DialogTitle>
            <DialogDescription>Saved as a draft. Nothing is sent until you publish.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input value={form.title || ''} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Message</Label>
              <textarea rows={4} value={form.body || ''} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" />
            </div>

            <div className="space-y-2">
              <Label>Channels</Label>
              <div className="flex gap-2">
                {(opts.channels || []).map((c) => {
                  const disabled = (c === 'email' && !opts.email_available) || c === 'sms';
                  return (
                    <Button key={c} type="button" size="sm" variant={form.channels.includes(c) ? 'default' : 'outline'}
                      disabled={disabled} onClick={() => toggleChannel(c)}>
                      {c === 'in_app' ? 'In-app' : c === 'email' ? 'Email' : 'SMS'}
                      {disabled && <span className="ml-1 text-[10px]">(off)</span>}
                    </Button>
                  );
                })}
              </div>
            </div>

            <Separator />
            <p className="text-sm font-medium">Audience</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label className="text-xs">Organisation status</Label>
                <Select value={form.audience.org_status || 'any'}
                  onValueChange={(v) => setAudience({ org_status: v === 'any' ? undefined : v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any</SelectItem>
                    {(opts.org_statuses || []).map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">User role</Label>
                <Select value={form.audience.user_roles?.[0] || 'any'}
                  onValueChange={(v) => setAudience({ user_roles: v === 'any' ? undefined : [v] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any</SelectItem>
                    {(opts.user_roles || []).map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label className="text-xs">Plan</Label>
                <Select value={form.audience.plan_ids?.[0]?.toString() || 'any'}
                  onValueChange={(v) => setAudience({ plan_ids: v === 'any' ? undefined : [Number(v)] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any plan</SelectItem>
                    {(opts.plans || []).map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {preview && (
              <div className={cn('rounded-lg border p-3 text-xs',
                preview.recipient_count === 0 ? 'border-amber-200 bg-amber-50 text-amber-800' : 'bg-muted/40')}>
                <p className="flex items-center gap-1.5 font-medium">
                  <Users className="h-3.5 w-3.5" /> {preview.recipient_count} recipient(s)
                </p>
                {preview.recipient_count > 0 && (
                  <p className="mt-1 text-muted-foreground">
                    {Object.entries(preview.by_organization).map(([o, n]) => `${o} (${n})`).join(' · ')}
                  </p>
                )}
                {preview.recipient_count === 0 && <p className="mt-1">Nobody matches this audience.</p>}
              </div>
            )}
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setComposing(false)} disabled={saving}>Cancel</Button>
            <Button disabled={saving || !form.title?.trim() || !form.body?.trim() || form.channels.length === 0}
              onClick={create}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save draft
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------- Publish confirmation ---------- */}
      <Dialog open={Boolean(publishing)} onOpenChange={(o) => !o && setPublishing(null)}>
        <DialogContent className="sm:max-w-md">
          {publishing && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600" /> Send to customers?
                </DialogTitle>
                <DialogDescription>{publishing.announcement.title}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  <p className="text-2xl font-bold">{publishing.count}</p>
                  <p className="text-xs">recipient{publishing.count === 1 ? '' : 's'} will receive this via{' '}
                    {(publishing.announcement.channels || []).join(' and ')}</p>
                </div>
                {publishing.count > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {Object.entries(publishing.by_org).map(([o, n]) => `${o} (${n})`).join(' · ')}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  This cannot be undone — a published announcement cannot be recalled.
                </p>
              </div>
              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={() => setPublishing(null)} disabled={saving}>Cancel</Button>
                <Button disabled={saving || publishing.count === 0} onClick={doPublish}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Send to {publishing.count}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ---------- Detail ---------- */}
      <Dialog open={Boolean(detail)} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  {detail.announcement.title} <Pill status={detail.announcement.status} />
                </DialogTitle>
                <DialogDescription>
                  {detail.announcement.created_by_name}
                  {detail.announcement.published_at ? ` · published ${formatDateTime(detail.announcement.published_at)}` : ''}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <p className="whitespace-pre-wrap rounded-lg border p-3 text-sm">{detail.announcement.body}</p>
                {detail.announcement.approved_by_name && (
                  <p className="text-xs text-muted-foreground">Approved by {detail.announcement.approved_by_name}</p>
                )}
                <Separator />
                <div>
                  <p className="mb-1.5 text-sm font-medium">Delivery</p>
                  <div className="flex flex-wrap gap-2">
                    {detail.delivery_stats.map((d, i) => (
                      <Badge key={i} variant="outline" className="text-[11px]">
                        {d.channel}: {d.c} {d.status}
                      </Badge>
                    ))}
                    {detail.delivery_stats.length === 0 && <span className="text-xs text-muted-foreground">Not sent</span>}
                  </div>
                </div>
                {detail.deliveries.length > 0 && (
                  <div className="max-h-48 space-y-1 overflow-y-auto">
                    {detail.deliveries.map((d) => (
                      <div key={d.id} className="flex items-center justify-between rounded border p-2 text-xs">
                        <span className="truncate">{d.recipient_email}</span>
                        <span className={cn(d.status === 'failed' ? 'text-red-600' : 'text-muted-foreground')}>
                          {d.channel} · {d.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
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

export default Announcements;
