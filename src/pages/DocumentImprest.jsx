import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, BellRing, CircleDot, Download, FileCheck2, Info,
  Search, ShieldAlert, WalletCards, X, Clock3,
} from 'lucide-react';
import { api } from '@/api/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StatCard } from '@/components/StatCard';
import { formatINR, formatDate, initials } from '@/lib/format';
import { cn } from '@/lib/utils';

const FALLBACK_DOCUMENTS = [
  {
    id: 'DI-2401',
    owner: 'Asha Menon',
    department: 'Sales',
    project: 'Green Valley Township',
    amount: 62000,
    status: 'approved',
    priority: 'high',
    requestedAt: '2026-07-11',
    dueAt: '2026-07-18',
  },
  {
    id: 'DI-2402',
    owner: 'Rohit Desai',
    department: 'Operations',
    project: 'Site Rehab K-27',
    amount: 145000,
    status: 'in_review',
    priority: 'medium',
    requestedAt: '2026-07-12',
    dueAt: '2026-07-20',
  },
  {
    id: 'DI-2403',
    owner: 'Nisha Rao',
    department: 'HR',
    project: 'New onboarding assets',
    amount: 38000,
    status: 'queued',
    priority: 'low',
    requestedAt: '2026-07-13',
    dueAt: '2026-07-19',
  },
  {
    id: 'DI-2404',
    owner: 'Arjun Patel',
    department: 'Finance',
    project: 'Annual software renewal',
    amount: 98000,
    status: 'rejected',
    priority: 'medium',
    requestedAt: '2026-07-09',
    dueAt: '2026-07-16',
  },
  {
    id: 'DI-2405',
    owner: 'Mira Kapoor',
    department: 'Engineering',
    project: 'Field inspection mission',
    amount: 76000,
    status: 'paid',
    priority: 'high',
    requestedAt: '2026-07-08',
    dueAt: '2026-07-15',
  },
];

const STATUS_META = {
  queued:    { label: 'Queued',    className: 'border-slate-200 bg-slate-50 text-slate-600',    dot: 'bg-slate-400',   bar: 'bg-slate-400' },
  in_review: { label: 'In review', className: 'border-amber-200 bg-amber-50 text-amber-700',    dot: 'bg-amber-500',   bar: 'bg-amber-500' },
  approved:  { label: 'Approved',  className: 'border-indigo-200 bg-indigo-50 text-indigo-700', dot: 'bg-indigo-500',  bar: 'bg-indigo-500' },
  paid:      { label: 'Paid',      className: 'border-emerald-200 bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500', bar: 'bg-emerald-500' },
  rejected:  { label: 'Rejected',  className: 'border-red-200 bg-red-50 text-red-700',          dot: 'bg-red-500',     bar: 'bg-red-500' },
};

const PRIORITY_META = {
  high:   'border-red-200 bg-red-50 text-red-700',
  medium: 'border-amber-200 bg-amber-50 text-amber-700',
  low:    'border-emerald-200 bg-emerald-50 text-emerald-700',
};

const STATUS_ORDER = { queued: 0, in_review: 1, approved: 2, paid: 3, rejected: 4 };

const PRIORITY_OPTIONS = [
  { value: 'all', label: 'All priority' },
  { value: 'high', label: 'High priority' },
  { value: 'medium', label: 'Medium priority' },
  { value: 'low', label: 'Low priority' },
];

const normalizeResponse = (value) => {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.documents)) return value.documents;
  if (Array.isArray(value?.data)) return value.data;
  return null;
};

const getOwner = (doc) => doc.owner || doc.requestedBy || doc.requested_by || 'Unassigned';
const getDepartment = (doc) => doc.department || doc.team || 'General';
const getProject = (doc) => doc.project || doc.description || 'General request';
const getDueDate = (doc) => doc.dueAt || doc.due_at;
const getRequestedDate = (doc) => doc.requestedAt || doc.requested_at;

const statusCount = (documents, status) => documents.filter((doc) => doc.status === status).length;

/** Still open and past its due date — the only date signal worth colouring. */
const isOverdue = (doc) => {
  const due = getDueDate(doc);
  if (!due || ['paid', 'rejected'].includes(doc.status)) return false;
  const ms = new Date(due).getTime();
  return !Number.isNaN(ms) && ms < Date.now();
};

const formatCompactINR = (value) => {
  const amount = Number(value || 0);
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(amount % 100000 === 0 ? 0 : 1)}L`;
  if (amount >= 1000) return `₹${Math.round(amount / 1000)}k`;
  return formatINR(amount);
};

const StatusBadge = ({ status }) => {
  const meta = STATUS_META[status] || STATUS_META.queued;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium', meta.className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />
      {meta.label}
    </span>
  );
};

const toCsv = (rows) => {
  const head = ['ID', 'Owner', 'Department', 'Project', 'Amount', 'Status', 'Priority', 'Requested', 'Due'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const body = rows.map((doc) => [
    doc.id, getOwner(doc), getDepartment(doc), getProject(doc), doc.amount,
    STATUS_META[doc.status]?.label || doc.status, doc.priority,
    getRequestedDate(doc), getDueDate(doc),
  ].map(esc).join(','));
  return [head.map(esc).join(','), ...body].join('\n');
};

const DocumentImprest = () => {
  const [documents, setDocuments] = useState(FALLBACK_DOCUMENTS);
  const [isDemo, setIsDemo] = useState(true);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');

  useEffect(() => {
    let isMounted = true;

    const load = async () => {
      try {
        const payload = await api.get('/owner/document-imprest');
        const list = normalizeResponse(payload);
        if (isMounted && Array.isArray(list) && list.length > 0) {
          setDocuments(list);
          setIsDemo(false);
        }
      } catch (_error) {
        // The fallback data keeps the layout useful during local development.
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    load();
    return () => { isMounted = false; };
  }, []);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();

    return documents
      .filter((doc) => {
        const statusMatch = statusFilter === 'all' || doc.status === statusFilter;
        const priorityMatch = priorityFilter === 'all' || doc.priority === priorityFilter;
        const textMatch = !term ||
          `${doc.id} ${getOwner(doc)} ${getDepartment(doc)} ${getProject(doc)}`.toLowerCase().includes(term);
        return statusMatch && priorityMatch && textMatch;
      })
      .sort((a, b) => (STATUS_ORDER[a.status] - STATUS_ORDER[b.status]) || new Date(getDueDate(a)) - new Date(getDueDate(b)));
  }, [documents, query, statusFilter, priorityFilter]);

  const kpis = useMemo(() => {
    const sum = (list) => list.reduce((acc, doc) => acc + Number(doc.amount || 0), 0);
    return {
      totalAmount: sum(documents),
      activeAmount: sum(documents.filter((doc) => ['queued', 'in_review', 'approved'].includes(doc.status))),
      paidAmount: sum(documents.filter((doc) => doc.status === 'paid')),
      open: statusCount(documents, 'queued') + statusCount(documents, 'in_review'),
      approved: statusCount(documents, 'approved') + statusCount(documents, 'paid'),
      risk: documents.filter((doc) => doc.priority === 'high' && doc.status !== 'paid').length,
    };
  }, [documents]);

  /** Real distribution across the loaded set — replaces the previously hardcoded health bars. */
  const breakdown = useMemo(() => {
    const total = documents.length || 1;
    return Object.entries(STATUS_META).map(([key, meta]) => {
      const count = statusCount(documents, key);
      return { key, label: meta.label, bar: meta.bar, count, pct: Math.round((count / total) * 100) };
    });
  }, [documents]);

  const attentionItems = useMemo(
    () => documents.filter((doc) => doc.priority === 'high' && doc.status !== 'paid').slice(0, 3),
    [documents]
  );

  const filterTabs = [
    { value: 'all', label: 'All', count: documents.length },
    { value: 'in_review', label: 'Needs review', count: statusCount(documents, 'in_review') },
    { value: 'queued', label: 'Queued', count: statusCount(documents, 'queued') },
    { value: 'approved', label: 'Approved', count: statusCount(documents, 'approved') },
  ];

  const isFiltered = Boolean(query.trim()) || statusFilter !== 'all' || priorityFilter !== 'all';

  const clearFilters = () => { setQuery(''); setStatusFilter('all'); setPriorityFilter('all'); };

  const exportCsv = () => {
    const blob = new Blob([toCsv(filtered)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `document-imprest-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* ---------- Page header ---------- */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Document imprest</h2>
          <p className="text-sm text-muted-foreground">
            Request intake, document review and controlled payouts across teams.
          </p>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={exportCsv} disabled={filtered.length === 0}>
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      {!loading && isDemo && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            Showing <span className="font-medium">sample data</span> — no live imprest feed is connected
            to this panel yet. Figures below are illustrative.
          </AlertDescription>
        </Alert>
      )}

      {/* ---------- KPIs ---------- */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={CircleDot} label="Open queue" value={kpis.open} hint="awaiting a decision" />
          <StatCard icon={FileCheck2} label="Approved" value={kpis.approved} hint={`${formatCompactINR(kpis.paidAmount)} paid out`} tone="success" />
          <StatCard icon={ShieldAlert} label="High attention" value={kpis.risk} hint="needs validation" tone="danger" />
          <StatCard icon={WalletCards} label="Active value" value={formatCompactINR(kpis.activeAmount)} hint={`${formatINR(kpis.totalAmount)} total`} tone="warning" />
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        {/* ---------- Request queue ---------- */}
        <Card className="min-w-0 overflow-hidden border-border/60">
          <div className="flex flex-col gap-3 border-b bg-muted/30 p-4 lg:flex-row lg:items-center lg:justify-between">
            <Tabs value={statusFilter} onValueChange={setStatusFilter}>
              <TabsList>
                {filterTabs.map((tab) => (
                  <TabsTrigger key={tab.value} value={tab.value} className="text-xs sm:text-sm">
                    {tab.label}
                    <span className="ml-1.5 text-muted-foreground">{tab.count}</span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1 lg:w-56 lg:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search requests…"
                  className="h-9 bg-card pl-9"
                />
              </div>
              <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                <SelectTrigger className="h-9 w-[150px] shrink-0 bg-card"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRIORITY_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
              {isFiltered && (
                <Button variant="ghost" size="sm" className="h-9 shrink-0 gap-1 text-muted-foreground" onClick={clearFilters}>
                  <X className="h-3.5 w-3.5" /> Clear
                </Button>
              )}
            </div>
          </div>

          <CardContent className="p-0">
            {loading ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="py-3 pl-4">Request</TableHead>
                      <TableHead className="py-3">Team / project</TableHead>
                      <TableHead className="py-3 text-right">Amount</TableHead>
                      <TableHead className="py-3">Due</TableHead>
                      <TableHead className="py-3">Status</TableHead>
                      <TableHead className="py-3 pr-4">Priority</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.length === 0 && (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={6} className="py-16 text-center">
                          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                            <Search className="h-6 w-6 text-muted-foreground/60" />
                          </div>
                          <p className="mt-3 text-sm font-medium">No requests found</p>
                          <p className="mt-1 text-sm text-muted-foreground">Try adjusting your search or filters.</p>
                          {isFiltered && (
                            <Button variant="outline" size="sm" className="mt-4" onClick={clearFilters}>Clear filters</Button>
                          )}
                        </TableCell>
                      </TableRow>
                    )}

                    {filtered.map((doc, index) => {
                      const owner = getOwner(doc);
                      const priority = doc.priority || 'low';
                      const overdue = isOverdue(doc);
                      return (
                        <TableRow key={doc.id || `${owner}-${index}`}>
                          <TableCell className="py-3 pl-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">
                                {initials(owner)}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium">{owner}</p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {doc.id} · Requested {formatDate(getRequestedDate(doc))}
                                </p>
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className="py-3">
                            <p className="truncate text-sm">{getDepartment(doc)}</p>
                            <p className="truncate text-xs text-muted-foreground">{getProject(doc)}</p>
                          </TableCell>

                          <TableCell className="py-3 text-right text-sm font-medium tabular-nums">
                            {formatINR(doc.amount)}
                          </TableCell>

                          <TableCell className="py-3">
                            <p className={cn('text-sm', overdue && 'font-medium text-red-600')}>
                              {formatDate(getDueDate(doc))}
                            </p>
                            {overdue && <p className="text-xs text-red-500">Overdue</p>}
                          </TableCell>

                          <TableCell className="py-3"><StatusBadge status={doc.status} /></TableCell>

                          <TableCell className="py-3 pr-4">
                            <Badge variant="outline" className={cn('rounded-full text-[11px] font-medium capitalize', PRIORITY_META[priority])}>
                              {priority}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>

          {!loading && filtered.length > 0 && (
            <div className="border-t bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
              Showing {filtered.length} of {documents.length} request{documents.length === 1 ? '' : 's'}
            </div>
          )}
        </Card>

        {/* ---------- Side rail ---------- */}
        <aside className="space-y-6">
          <Card className="border-border/60">
            <CardHeader className="flex-row items-start justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="text-base">Attention needed</CardTitle>
                <CardDescription>High priority, not yet paid</CardDescription>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                <BellRing className="h-4 w-4" />
              </span>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {attentionItems.length > 0 ? attentionItems.map((doc) => (
                <div key={`${doc.id}-attention`} className="rounded-xl border border-red-100 bg-red-50/50 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{doc.id} · {getOwner(doc)}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{getProject(doc)}</p>
                    </div>
                    <Badge variant="outline" className="shrink-0 border-red-200 bg-card text-[10px] text-red-600">High</Badge>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{formatINR(doc.amount)}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock3 className="h-3 w-3" /> Due {formatDate(getDueDate(doc))}
                    </span>
                  </div>
                </div>
              )) : (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  All high-priority requests are clear.
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Status breakdown</CardTitle>
              <CardDescription>Across {documents.length} loaded request{documents.length === 1 ? '' : 's'}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              {breakdown.map(({ key, label, bar, count, pct }) => (
                <div key={key}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-medium tabular-nums">{count} <span className="text-muted-foreground">· {pct}%</span></span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div className={cn('h-full rounded-full', bar)} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
};

export default DocumentImprest;
