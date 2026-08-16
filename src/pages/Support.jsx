import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  LifeBuoy, Plus, Search, X, AlertTriangle, Clock, UserCheck, Loader2,
  Lock, MessageSquare, StickyNote, GitMerge, Send,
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
import { formatDateTime, initials } from '@/lib/format';
import { cn } from '@/lib/utils';

const STATUS_META = {
  open:             { label: 'Open',             pill: 'border-indigo-200 bg-indigo-50 text-indigo-700' },
  waiting_customer: { label: 'Waiting: customer', pill: 'border-amber-200 bg-amber-50 text-amber-700' },
  waiting_internal: { label: 'Waiting: internal', pill: 'border-violet-200 bg-violet-50 text-violet-700' },
  resolved:         { label: 'Resolved',         pill: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  closed:           { label: 'Closed',           pill: 'border-slate-200 bg-slate-50 text-slate-600' },
  merged:           { label: 'Merged',           pill: 'border-slate-200 bg-slate-50 text-slate-500' },
};

const PRIORITY_META = {
  urgent: 'border-red-200 bg-red-50 text-red-700',
  high:   'border-amber-200 bg-amber-50 text-amber-700',
  normal: 'border-slate-200 bg-slate-50 text-slate-600',
  low:    'border-emerald-200 bg-emerald-50 text-emerald-700',
};

const Pill = ({ status }) => {
  const m = STATUS_META[status] || STATUS_META.open;
  return <Badge variant="outline" className={cn('text-[11px] font-medium', m.pill)}>{m.label}</Badge>;
};

const Support = () => {
  const { can, user } = useAuth();
  const [data, setData] = useState({ tickets: [], summary: {}, options: {} });
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ priority: 'normal', category: 'question' });
  const [reply, setReply] = useState('');
  const [replyVisibility, setReplyVisibility] = useState('public');
  const [saving, setSaving] = useState(false);

  const canWrite = can('support.write');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (status !== 'all') p.set('status', status);
      if (query.trim()) p.set('q', query.trim());
      setData(await api.get(`/owner/support/tickets?${p.toString()}`));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [status, query]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);
  useRefreshSignal(load);

  const open = async (id) => {
    try { setDetail(await api.get(`/owner/support/tickets/${id}`)); }
    catch (err) { toast.error(err.message); }
  };

  const act = async (fn) => {
    setSaving(true);
    try {
      const d = await fn();
      toast.success(d.message);
      if (detail) await open(detail.ticket.id);
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const send = async () => {
    if (!reply.trim()) return;
    setSaving(true);
    try {
      const d = await api.post(`/owner/support/tickets/${detail.ticket.id}/messages`, {
        body: reply, visibility: replyVisibility,
      });
      toast.success(d.message);
      setReply('');
      await open(detail.ticket.id);
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const create = async () => {
    setSaving(true);
    try {
      const d = await api.post('/owner/support/tickets', {
        ...form,
        organization_id: form.organization_id ? Number(form.organization_id) : undefined,
      });
      toast.success(d.message);
      setCreating(false);
      setForm({ priority: 'normal', category: 'question' });
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const s = data.summary || {};
  const t = detail?.ticket;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Support &amp; Tickets</h2>
          <p className="text-sm text-muted-foreground">
            Customer issues, with the full message history and status timeline.
          </p>
        </div>
        <Button size="sm" className="gap-1.5" disabled={!canWrite} onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" /> New ticket
        </Button>
      </div>

      <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Internal notes are stored separately from customer replies and are filtered out
          of the customer view by the server — they can never appear in a reply.
        </span>
      </div>

      {loading && !data.tickets.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={LifeBuoy} label="Open" value={s.open || 0} hint={`${s.total || 0} total`} />
          <StatCard icon={UserCheck} label="Unassigned" value={s.unassigned || 0} tone="warning" />
          <StatCard icon={AlertTriangle} label="SLA breached" value={s.sla_breached || 0} tone="danger" />
          <StatCard icon={Clock} label="Resolved" value={s.by_status?.resolved || 0} tone="success" />
        </div>
      )}

      <Card className="overflow-hidden border-border/60">
        <div className="flex flex-col gap-3 border-b bg-muted/30 p-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs value={status} onValueChange={setStatus}>
            <TabsList>
              <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
              <TabsTrigger value="open" className="text-xs">Open</TabsTrigger>
              <TabsTrigger value="waiting_customer" className="text-xs">Waiting</TabsTrigger>
              <TabsTrigger value="resolved" className="text-xs">Resolved</TabsTrigger>
              <TabsTrigger value="closed" className="text-xs">Closed</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex items-center gap-2">
            <div className="relative w-full lg:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Subject, number or organisation…" value={query}
                onChange={(e) => setQuery(e.target.value)} className="h-9 bg-card pl-9" />
            </div>
            {(query || status !== 'all') && (
              <Button variant="ghost" size="sm" className="h-9 gap-1 text-muted-foreground"
                onClick={() => { setQuery(''); setStatus('all'); }}>
                <X className="h-3.5 w-3.5" /> Clear
              </Button>
            )}
          </div>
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
                    <TableHead className="py-3 pl-4">Ticket</TableHead>
                    <TableHead className="py-3">Organisation</TableHead>
                    <TableHead className="py-3">Priority</TableHead>
                    <TableHead className="py-3">Status</TableHead>
                    <TableHead className="py-3">Assigned</TableHead>
                    <TableHead className="py-3">SLA</TableHead>
                    <TableHead className="py-3 pr-4 text-right" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.tickets.length === 0 && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={7} className="py-16 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                          <LifeBuoy className="h-6 w-6 text-muted-foreground/60" />
                        </div>
                        <p className="mt-3 text-sm font-medium">No tickets</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {query || status !== 'all' ? 'Nothing matches these filters.' : 'Customer issues will appear here.'}
                        </p>
                      </TableCell>
                    </TableRow>
                  )}

                  {data.tickets.map((tk) => (
                    <TableRow key={tk.id}>
                      <TableCell className="py-3 pl-4">
                        <p className="truncate text-sm font-medium">{tk.subject}</p>
                        <p className="text-xs text-muted-foreground">
                          {tk.ticket_number} · {formatDateTime(tk.created_at)}
                        </p>
                      </TableCell>
                      <TableCell className="py-3 text-sm">
                        {tk.organization_name || <span className="text-muted-foreground/60">—</span>}
                      </TableCell>
                      <TableCell className="py-3">
                        <Badge variant="outline" className={cn('text-[11px] capitalize', PRIORITY_META[tk.priority])}>
                          {tk.priority}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-3"><Pill status={tk.status} /></TableCell>
                      <TableCell className="py-3 text-sm">
                        {tk.assigned_to_name || <span className="text-amber-600">Unassigned</span>}
                      </TableCell>
                      <TableCell className="py-3 text-xs">
                        {tk.first_response_at
                          ? <span className="text-emerald-600">Answered</span>
                          : tk.sla_breached
                            ? <span className="font-medium text-red-600">Breached</span>
                            : tk.sla_minutes_left != null
                              ? <span className="text-muted-foreground">{tk.sla_minutes_left}m left</span>
                              : <span className="text-muted-foreground/60">—</span>}
                      </TableCell>
                      <TableCell className="py-3 pr-4 text-right">
                        <Button variant="outline" size="sm" className="h-8" onClick={() => open(tk.id)}>Open</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ---------- New ticket ---------- */}
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New ticket</DialogTitle>
            <DialogDescription>Raise an issue on a customer's behalf.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Subject</Label>
              <Input value={form.subject || ''} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Priority</Label>
                <Select value={form.priority} onValueChange={(v) => setForm((f) => ({ ...f, priority: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(data.options.priorities || []).map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(data.options.categories || []).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Org ID</Label>
                <Input type="number" value={form.organization_id || ''}
                  onChange={(e) => setForm((f) => ({ ...f, organization_id: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <textarea rows={3} value={form.description || ''}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setCreating(false)} disabled={saving}>Cancel</Button>
            <Button disabled={saving || !form.subject?.trim()} onClick={create}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Create ticket
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------- Ticket detail ---------- */}
      <Dialog open={Boolean(detail)} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {t && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  {t.ticket_number}
                  <Pill status={t.status} />
                  <Badge variant="outline" className={cn('text-[11px] capitalize', PRIORITY_META[t.priority])}>
                    {t.priority}
                  </Badge>
                </DialogTitle>
                <DialogDescription>{t.subject}</DialogDescription>
              </DialogHeader>

              <div className="grid gap-3 rounded-lg border bg-muted/30 p-3 text-xs sm:grid-cols-3">
                <div><p className="text-muted-foreground">Organisation</p><p className="mt-0.5 font-medium">{t.organization_name || '—'}</p></div>
                <div><p className="text-muted-foreground">Requester</p><p className="mt-0.5 font-medium">{t.requester_email || '—'}</p></div>
                <div><p className="text-muted-foreground">Assigned</p><p className="mt-0.5 font-medium">{t.assigned_to_name || 'Unassigned'}</p></div>
                <div><p className="text-muted-foreground">First response</p><p className="mt-0.5 font-medium">{t.first_response_at ? formatDateTime(t.first_response_at) : 'Pending'}</p></div>
                <div><p className="text-muted-foreground">SLA target</p><p className="mt-0.5 font-medium">{t.sla_target_minutes} min</p></div>
                <div><p className="text-muted-foreground">Resolved</p><p className="mt-0.5 font-medium">{t.resolved_at ? formatDateTime(t.resolved_at) : '—'}</p></div>
              </div>

              {t.description && <p className="rounded-lg border p-3 text-sm">{t.description}</p>}

              {/* Quick actions */}
              {t.status !== 'merged' && (
                <div className="flex flex-wrap gap-2">
                  {!t.assigned_to && (
                    <Button size="sm" variant="outline" disabled={!canWrite || saving}
                      onClick={() => act(() => api.patch(`/owner/support/tickets/${t.id}`, { assigned_to: user?.id }))}>
                      <UserCheck className="h-3.5 w-3.5" /> Assign to me
                    </Button>
                  )}
                  {['open', 'waiting_customer', 'waiting_internal'].includes(t.status) && (
                    <Button size="sm" variant="outline" disabled={!canWrite || saving}
                      onClick={() => act(() => api.patch(`/owner/support/tickets/${t.id}`, { status: 'resolved' }))}>
                      Resolve
                    </Button>
                  )}
                  {t.status === 'resolved' && (
                    <>
                      <Button size="sm" variant="outline" disabled={!canWrite || saving}
                        onClick={() => act(() => api.patch(`/owner/support/tickets/${t.id}`, { status: 'closed' }))}>
                        Close
                      </Button>
                      <Button size="sm" variant="ghost" disabled={!canWrite || saving}
                        onClick={() => act(() => api.patch(`/owner/support/tickets/${t.id}`, { status: 'open' }))}>
                        Reopen
                      </Button>
                    </>
                  )}
                </div>
              )}

              <Separator />

              {/* Conversation */}
              <div>
                <p className="mb-2 text-sm font-medium">Conversation</p>
                <div className="space-y-2">
                  {detail.messages.length === 0 && (
                    <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                      No messages yet.
                    </p>
                  )}
                  {detail.messages.map((m) => (
                    <div key={m.id} className={cn('rounded-lg border p-3',
                      m.visibility === 'internal' ? 'border-amber-200 bg-amber-50/60' : 'bg-card')}>
                      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium">
                        {m.visibility === 'internal'
                          ? <><StickyNote className="h-3 w-3 text-amber-600" /><span className="text-amber-700">Internal note</span></>
                          : <><MessageSquare className="h-3 w-3 text-muted-foreground" /><span className="text-muted-foreground">Reply to customer</span></>}
                        <span className="text-muted-foreground">· {m.author_name || 'System'} · {formatDateTime(m.created_at)}</span>
                      </div>
                      <p className="whitespace-pre-wrap text-sm">{m.body}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Reply box */}
              {t.status !== 'merged' && canWrite && (
                <div className="space-y-2 rounded-lg border p-3">
                  <div className="flex items-center gap-2">
                    <Select value={replyVisibility} onValueChange={setReplyVisibility}>
                      <SelectTrigger className="h-8 w-[190px] text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="public">Reply to customer</SelectItem>
                        <SelectItem value="internal">Internal note</SelectItem>
                      </SelectContent>
                    </Select>
                    {replyVisibility === 'internal' && (
                      <span className="text-xs text-amber-700">Not visible to the customer</span>
                    )}
                  </div>
                  <textarea rows={3} value={reply} onChange={(e) => setReply(e.target.value)}
                    placeholder={replyVisibility === 'internal' ? 'Note for the team…' : 'Reply to the customer…'}
                    className={cn('flex w-full rounded-md border px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                      replyVisibility === 'internal' ? 'border-amber-300 bg-amber-50/40' : 'border-input bg-transparent')} />
                  <div className="flex justify-end">
                    <Button size="sm" disabled={saving || !reply.trim()} onClick={send}>
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Send
                    </Button>
                  </div>
                </div>
              )}

              {/* Timeline */}
              {detail.events.length > 0 && (
                <>
                  <Separator />
                  <div>
                    <p className="mb-2 text-sm font-medium">Timeline</p>
                    <div className="space-y-1">
                      {detail.events.map((e) => (
                        <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-xs">
                          <span>
                            <span className="font-medium capitalize">{e.event_type.replace(/_/g, ' ')}</span>
                            {e.from_value && e.to_value && (
                              <span className="text-muted-foreground"> · {e.from_value} → {e.to_value}</span>
                            )}
                            {e.note && <span className="text-muted-foreground"> · {e.note}</span>}
                          </span>
                          <span className="text-muted-foreground">{e.actor_name} · {formatDateTime(e.created_at)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {t.merged_into && (
                <p className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                  <GitMerge className="h-3.5 w-3.5" /> Merged into ticket #{t.merged_into}
                </p>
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

export default Support;
