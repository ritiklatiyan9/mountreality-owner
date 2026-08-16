import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Search, Download, X, ShieldCheck, ShieldAlert, ShieldX, ScrollText,
  ChevronLeft, ChevronRight, Info, Lock,
} from 'lucide-react';
import { api } from '@/api/client';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { useUrlState } from '@/hooks/useUrlState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 25;

/** Result is a reserved status signal — always icon + label, never colour alone. */
const RESULT_META = {
  success: { label: 'Success', icon: ShieldCheck, pill: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  failure: { label: 'Failure', icon: ShieldAlert, pill: 'border-amber-200 bg-amber-50 text-amber-700' },
  denied:  { label: 'Denied',  icon: ShieldX,     pill: 'border-red-200 bg-red-50 text-red-700' },
};

const CATEGORIES = [
  { value: 'all', label: 'All' },
  { value: 'organisation', label: 'Organisation' },
  { value: 'billing', label: 'Billing' },
  { value: 'security', label: 'Security' },
  { value: 'data', label: 'Data' },
  { value: 'access', label: 'Access' },
  { value: 'support', label: 'Support' },
];

const RESULT_OPTIONS = [
  { value: 'all', label: 'All results' },
  { value: 'success', label: 'Success' },
  { value: 'failure', label: 'Failure' },
  { value: 'denied', label: 'Denied' },
];

const ResultPill = ({ result }) => {
  const meta = RESULT_META[result] || RESULT_META.success;
  const Icon = meta.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium', meta.pill)}>
      <Icon className="h-3 w-3" />
      {meta.label}
    </span>
  );
};

const Detail = ({ label, value, mono }) => (
  <div>
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className={cn('mt-0.5 break-words text-sm', mono && 'font-mono text-xs', !value && 'text-muted-foreground/60')}>
      {value || '—'}
    </p>
  </div>
);

const AuditLogs = () => {
  const [data, setData] = useState({ events: [], total: 0, facets: {} });
  const [loading, setLoading] = useState(true);
  // The audit log is the page most worth linking to (spec 22): a filtered view is
  // evidence, and it should survive a refresh and travel to a colleague intact.
  const [urlState, setUrlState] = useUrlState({ q: '', category: 'all', result: 'all', from: '', to: '', offset: 0 });
  const category = urlState.category;
  const result = urlState.result;
  const from = urlState.from;
  const to = urlState.to;
  const offset = Number(urlState.offset) || 0;
  const setCategory = (v) => setUrlState({ category: v, offset: 0 });
  const setResult = (v) => setUrlState({ result: v, offset: 0 });
  const setFrom = (v) => setUrlState({ from: v, offset: 0 });
  const setTo = (v) => setUrlState({ to: v, offset: 0 });
  const setOffset = (v) => setUrlState({ offset: v });
  const [query, setQuery] = useState(urlState.q);
  const [debounced, setDebounced] = useState(urlState.q);
  const [active, setActive] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(query);
      // The settled term goes into the URL with the page reset — one rewrite per
      // keystroke would fill the back button with half-typed searches.
      setUrlState({ q: query.trim(), offset: 0 });
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const params = useMemo(() => {
    const p = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
    if (debounced.trim()) p.set('q', debounced.trim());
    if (category !== 'all') p.set('category', category);
    if (result !== 'all') p.set('result', result);
    if (from) p.set('from', new Date(from).toISOString());
    if (to) p.set('to', new Date(`${to}T23:59:59`).toISOString());
    return p;
  }, [debounced, category, result, from, to, offset]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api.get(`/owner/audit?${params.toString()}`));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const isFiltered = Boolean(debounced.trim()) || category !== 'all' || result !== 'all' || from || to;
  const clearFilters = () => {
    setQuery(''); setCategory('all'); setResult('all'); setFrom(''); setTo(''); setOffset(0);
  };

  /** Export goes through fetch so the auth header and the integrity digest are preserved. */
  const exportCsv = async () => {
    try {
      const p = new URLSearchParams(params);
      p.delete('limit'); p.delete('offset');
      const res = await fetch(`${import.meta.env.VITE_API_URL || ''}/owner/audit/export?${p.toString()}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('ownerToken')}` },
      });
      if (!res.ok) throw new Error('Export failed');
      const digest = res.headers.get('X-Audit-SHA256');
      const rows = res.headers.get('X-Audit-Rows');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `owner-audit-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${rows} events`, { description: `SHA-256 ${digest?.slice(0, 16)}…` });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const page = Math.floor(offset / PAGE_SIZE) + 1;
  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      {/* ---------- Header ---------- */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Audit Logs</h2>
          <p className="text-sm text-muted-foreground">
            Immutable record of every privileged action taken in the Owner Panel.
          </p>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={exportCsv} disabled={data.total === 0}>
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          This log is append-only — there is no edit or delete path. Failed and denied
          actions are recorded alongside successful ones, and exports carry a SHA-256 digest.
        </span>
      </div>

      {/* ---------- Filters ---------- */}
      <Card className="overflow-hidden border-border/60">
        <div className="space-y-3 border-b bg-muted/30 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Tabs value={category} onValueChange={(v) => { setCategory(v); setOffset(0); }}>
              <TabsList>
                {CATEGORIES.map((c) => (
                  <TabsTrigger key={c.value} value={c.value} className="text-xs">
                    {c.label}
                    {c.value !== 'all' && data.facets?.category?.[c.value] != null && (
                      <span className="ml-1.5 text-muted-foreground">{data.facets.category[c.value]}</span>
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <div className="flex items-center gap-2">
              <div className="relative w-full lg:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search actor, action, org…"
                  value={query} onChange={(e) => setQuery(e.target.value)}
                  className="h-9 bg-card pl-9"
                />
              </div>
              <Select value={result} onValueChange={(v) => { setResult(v); setOffset(0); }}>
                <SelectTrigger className="h-9 w-[140px] shrink-0 bg-card"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {RESULT_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>From</span>
            <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setOffset(0); }} className="h-8 w-[150px] bg-card" />
            <span>to</span>
            <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setOffset(0); }} className="h-8 w-[150px] bg-card" />
            {isFiltered && (
              <Button variant="ghost" size="sm" className="h-8 gap-1" onClick={clearFilters}>
                <X className="h-3.5 w-3.5" /> Clear
              </Button>
            )}
          </div>
        </div>

        {/* ---------- Table ---------- */}
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-3 pl-4">When</TableHead>
                    <TableHead className="py-3">Actor</TableHead>
                    <TableHead className="py-3">Action</TableHead>
                    <TableHead className="py-3">Organisation</TableHead>
                    <TableHead className="py-3">Result</TableHead>
                    <TableHead className="py-3 pr-4 text-right">Detail</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.events.length === 0 && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={6} className="py-16 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                          <ScrollText className="h-6 w-6 text-muted-foreground/60" />
                        </div>
                        <p className="mt-3 text-sm font-medium">No audit events</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {isFiltered ? 'No event matches these filters.' : 'Privileged actions will appear here as they happen.'}
                        </p>
                        {isFiltered && (
                          <Button variant="outline" size="sm" className="mt-4" onClick={clearFilters}>Clear filters</Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )}

                  {data.events.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="py-3 pl-4">
                        <p className="whitespace-nowrap text-sm">{formatDateTime(e.created_at)}</p>
                        <p className="text-xs text-muted-foreground">#{e.id}</p>
                      </TableCell>
                      <TableCell className="py-3">
                        <p className="text-sm">{e.actor_name || 'System'}</p>
                        <p className="text-xs text-muted-foreground">{e.actor_role || '—'}</p>
                      </TableCell>
                      <TableCell className="py-3">
                        <Badge variant="secondary" className="font-mono text-[11px] font-medium">{e.action}</Badge>
                        <p className="mt-1 max-w-md truncate text-xs text-muted-foreground">{e.summary}</p>
                      </TableCell>
                      <TableCell className="py-3 text-sm">
                        {e.organization_name || <span className="text-muted-foreground/60">—</span>}
                      </TableCell>
                      <TableCell className="py-3"><ResultPill result={e.result} /></TableCell>
                      <TableCell className="py-3 pr-4 text-right">
                        <Button variant="ghost" size="sm" className="h-8 gap-1.5" onClick={() => setActive(e)}>
                          <Info className="h-3.5 w-3.5" /> View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>

        {/* ---------- Pagination ---------- */}
        {!loading && data.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
            <span>
              Showing {offset + 1}–{Math.min(offset + PAGE_SIZE, data.total)} of {data.total} event{data.total === 1 ? '' : 's'}
            </span>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" className="h-7 gap-1" disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </Button>
              <span className="px-2">Page {page} of {pages}</span>
              <Button variant="outline" size="sm" className="h-7 gap-1" disabled={offset + PAGE_SIZE >= data.total}
                onClick={() => setOffset(offset + PAGE_SIZE)}>
                Next <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* ---------- Event detail ---------- */}
      <Dialog open={Boolean(active)} onOpenChange={(open) => !open && setActive(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {active && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-base">{active.action}</span>
                  <ResultPill result={active.result} />
                </DialogTitle>
                <DialogDescription>{active.summary}</DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Detail label="Event ID" value={`#${active.id}`} />
                  <Detail label="Timestamp" value={formatDateTime(active.created_at)} />
                  <Detail label="Category" value={active.category} />
                  <Detail label="Actor" value={active.actor_name} />
                  <Detail label="Actor role" value={active.actor_role} />
                  <Detail label="Actor email" value={active.actor_email} />
                  <Detail label="Organisation" value={active.organization_name} />
                  <Detail label="Resource type" value={active.resource_type} />
                  <Detail label="Resource ID" value={active.resource_id} />
                </div>

                <Separator />

                <div className="grid gap-4 sm:grid-cols-2">
                  <Detail label="IP address" value={active.ip_address} mono />
                  <Detail label="Request ID" value={active.request_id} mono />
                </div>
                <Detail label="User agent" value={active.user_agent} mono />

                {(active.metadata?.before || active.metadata?.after) && (
                  <>
                    <Separator />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="mb-1 text-xs font-medium text-muted-foreground">Before</p>
                        <pre className="overflow-x-auto rounded-lg border bg-muted/40 p-3 text-xs">
                          {JSON.stringify(active.metadata.before ?? null, null, 2)}
                        </pre>
                      </div>
                      <div>
                        <p className="mb-1 text-xs font-medium text-muted-foreground">After</p>
                        <pre className="overflow-x-auto rounded-lg border bg-muted/40 p-3 text-xs">
                          {JSON.stringify(active.metadata.after ?? null, null, 2)}
                        </pre>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AuditLogs;
