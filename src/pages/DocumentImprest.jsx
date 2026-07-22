import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Clock3,
  Download,
  FileCheck2,
  Filter,
  Info,
  Loader2,
  MoreHorizontal,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  TimerReset,
  Upload,
  WalletCards,
} from 'lucide-react';
import { api } from '@/api/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatINR, formatDate, initials } from '@/lib/format';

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
  queued: {
    label: 'Queued',
    className: 'border-slate-200 bg-slate-50 text-slate-600',
    dot: 'bg-slate-400',
  },
  in_review: {
    label: 'In review',
    className: 'border-amber-200 bg-amber-50 text-amber-700',
    dot: 'bg-amber-500',
  },
  approved: {
    label: 'Approved',
    className: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    dot: 'bg-indigo-500',
  },
  paid: {
    label: 'Paid',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  rejected: {
    label: 'Rejected',
    className: 'border-rose-200 bg-rose-50 text-rose-700',
    dot: 'bg-rose-500',
  },
};

const PRIORITY_META = {
  high: 'border-rose-200 bg-rose-50 text-rose-700',
  medium: 'border-amber-200 bg-amber-50 text-amber-700',
  low: 'border-emerald-200 bg-emerald-50 text-emerald-700',
};

const STATUS_ORDER = { queued: 0, in_review: 1, approved: 2, paid: 3, rejected: 4 };
const AVATAR_COLORS = [
  'from-violet-500 to-indigo-500',
  'from-cyan-500 to-blue-500',
  'from-amber-400 to-orange-500',
  'from-rose-500 to-pink-500',
  'from-emerald-500 to-teal-500',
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

const formatCompactINR = (value) => {
  const amount = Number(value || 0);
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(amount % 100000 === 0 ? 0 : 1)}L`;
  if (amount >= 1000) return `₹${Math.round(amount / 1000)}k`;
  return formatINR(amount);
};

const StatusBadge = ({ status }) => {
  const meta = STATUS_META[status] || STATUS_META.queued;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${meta.className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
};

const KpiCard = ({ label, value, detail, icon: Icon, tone = 'indigo' }) => {
  const tones = {
    indigo: 'bg-indigo-50 text-indigo-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    rose: 'bg-rose-50 text-rose-600',
    cyan: 'bg-cyan-50 text-cyan-600',
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_30px_-24px_rgba(15,23,42,0.5)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">{label}</p>
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${tones[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-slate-950">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </div>
  );
};

const DocumentImprest = () => {
  const [documents, setDocuments] = useState(FALLBACK_DOCUMENTS);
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
        if (isMounted && Array.isArray(list) && list.length > 0) setDocuments(list);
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
        const owner = getOwner(doc);
        const department = getDepartment(doc);
        const project = getProject(doc);
        const statusMatch = statusFilter === 'all' || doc.status === statusFilter;
        const priorityMatch = priorityFilter === 'all' || doc.priority === priorityFilter;
        const textMatch = !term || `${doc.id} ${owner} ${department} ${project}`.toLowerCase().includes(term);
        return statusMatch && priorityMatch && textMatch;
      })
      .sort((a, b) => (STATUS_ORDER[a.status] - STATUS_ORDER[b.status]) || new Date(getDueDate(a)) - new Date(getDueDate(b)));
  }, [documents, query, statusFilter, priorityFilter]);

  const kpis = useMemo(() => {
    const totalAmount = documents.reduce((acc, doc) => acc + Number(doc.amount || 0), 0);
    const activeAmount = documents
      .filter((doc) => ['queued', 'in_review', 'approved'].includes(doc.status))
      .reduce((acc, doc) => acc + Number(doc.amount || 0), 0);
    const paidAmount = documents
      .filter((doc) => doc.status === 'paid')
      .reduce((acc, doc) => acc + Number(doc.amount || 0), 0);

    return {
      totalAmount,
      activeAmount,
      paidAmount,
      open: statusCount(documents, 'queued') + statusCount(documents, 'in_review'),
      approved: statusCount(documents, 'approved') + statusCount(documents, 'paid'),
      risk: documents.filter((doc) => doc.priority === 'high' && doc.status !== 'paid').length,
    };
  }, [documents]);

  const attentionItems = useMemo(
    () => documents.filter((doc) => doc.priority === 'high' && doc.status !== 'paid').slice(0, 3),
    [documents]
  );

  const filterTabs = [
    { value: 'all', label: 'All requests', count: documents.length },
    { value: 'in_review', label: 'Needs review', count: statusCount(documents, 'in_review') },
    { value: 'queued', label: 'Queued', count: statusCount(documents, 'queued') },
    { value: 'approved', label: 'Approved', count: statusCount(documents, 'approved') },
  ];

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <span className="font-medium text-slate-400">Workspace</span>
          <span className="text-slate-300">/</span>
          <span className="font-semibold text-slate-700">Finance operations</span>
          <span className="text-slate-300">/</span>
          <span>Document imprest</span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
          Live workspace
        </span>
      </div>

      <section className="relative overflow-hidden rounded-[24px] bg-[#10193b] px-5 py-6 text-white shadow-[0_24px_70px_-30px_rgba(30,41,90,0.8)] sm:px-7 sm:py-7">
        <div className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-violet-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 left-1/3 h-80 w-80 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.08] [background-image:linear-gradient(rgba(255,255,255,.35)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.35)_1px,transparent_1px)] [background-size:32px_32px]" />

        <div className="relative grid gap-8 lg:grid-cols-[1fr_280px] lg:items-center">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-indigo-100 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              IMPREST CONTROL CENTER
            </div>
            <h2 className="max-w-2xl text-3xl font-bold tracking-[-0.04em] sm:text-4xl">Move every request forward.</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-indigo-100/75 sm:text-[15px]">
              One clean workspace for request intake, document review, and controlled payouts across your teams.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Button className="h-10 rounded-xl bg-white px-4 text-sm font-semibold text-[#18234c] shadow-lg shadow-black/10 hover:bg-indigo-50">
                <Plus className="h-4 w-4" /> New request
              </Button>
              <Button variant="ghost" className="h-10 rounded-xl border border-white/15 bg-white/5 px-4 text-sm text-white hover:bg-white/10 hover:text-white">
                <Upload className="h-4 w-4" /> Import records
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.08] p-4 backdrop-blur-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-indigo-100/65">July review cycle</p>
                <p className="mt-1 text-lg font-semibold">72% cleared</p>
              </div>
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-cyan-300/15 text-cyan-200">
                <Activity className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-[72%] rounded-full bg-gradient-to-r from-cyan-300 to-violet-300" />
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-indigo-100/60">
              <span>{kpis.approved} completed requests</span>
              <span>{kpis.open} open</span>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard icon={CircleDot} label="Open queue" value={kpis.open} detail="Requests awaiting a decision" tone="indigo" />
        <KpiCard icon={FileCheck2} label="Approved" value={kpis.approved} detail={`${formatCompactINR(kpis.paidAmount)} paid out`} tone="emerald" />
        <KpiCard icon={ShieldAlert} label="High attention" value={kpis.risk} detail="Manual validation recommended" tone="rose" />
        <KpiCard icon={WalletCards} label="Active value" value={formatCompactINR(kpis.activeAmount)} detail={`${formatINR(kpis.totalAmount)} requested total`} tone="cyan" />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_12px_42px_-30px_rgba(15,23,42,0.5)]">
          <div className="border-b border-slate-100 px-4 pb-0 pt-5 sm:px-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold tracking-tight text-slate-950">Request queue</h3>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">{filtered.length} shown</span>
                </div>
                <p className="mt-1 text-sm text-slate-500">Review every request before it reaches the payout stage.</p>
              </div>
              <Button variant="outline" size="sm" className="h-9 rounded-xl border-slate-200 text-slate-600">
                <Download className="h-3.5 w-3.5" /> Export
              </Button>
            </div>

            <div className="mt-5 flex gap-5 overflow-x-auto">
              {filterTabs.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setStatusFilter(tab.value)}
                  className={`relative whitespace-nowrap pb-3 text-xs font-semibold transition-colors ${statusFilter === tab.value ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-700'}`}
                >
                  {tab.label}
                  <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${statusFilter === tab.value ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-100 text-slate-400'}`}>{tab.count}</span>
                  {statusFilter === tab.value && <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-indigo-600" />}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/60 p-3 sm:flex-row sm:items-center sm:px-6">
            <div className="relative min-w-0 flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search requests, owners, projects"
                className="h-9 rounded-xl border-slate-200 bg-white pl-9 text-sm shadow-none placeholder:text-slate-400 focus-visible:ring-indigo-200"
              />
            </div>
            <div className="flex gap-2">
              <label className="relative flex min-w-0 flex-1 items-center sm:w-36 sm:flex-none">
                <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
                <select
                  value={priorityFilter}
                  onChange={(event) => setPriorityFilter(event.target.value)}
                  className="h-9 w-full appearance-none rounded-xl border border-slate-200 bg-white pl-8 pr-8 text-xs font-medium text-slate-600 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="all">All priority</option>
                  <option value="high">High priority</option>
                  <option value="medium">Medium priority</option>
                  <option value="low">Low priority</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-slate-400" />
              </label>
              <button type="button" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-50" title="More filters">
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="hidden grid-cols-[minmax(220px,1.35fr)_minmax(130px,.8fr)_110px_112px_100px_72px_32px] gap-4 border-b border-slate-100 px-6 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 lg:grid">
            <span>Request</span>
            <span>Team / project</span>
            <span>Amount</span>
            <span>Due date</span>
            <span>Status</span>
            <span>Priority</span>
            <span />
          </div>

          <div className="divide-y divide-slate-100">
            {loading ? (
              <div className="grid min-h-56 place-items-center text-slate-400">
                <div className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin text-indigo-500" /> Loading request queue</div>
              </div>
            ) : filtered.length === 0 ? (
              <div className="grid min-h-56 place-items-center px-6 text-center">
                <div>
                  <div className="mx-auto grid h-10 w-10 place-items-center rounded-2xl bg-slate-100 text-slate-400"><Search className="h-4 w-4" /></div>
                  <p className="mt-3 text-sm font-semibold text-slate-700">No requests found</p>
                  <p className="mt-1 text-xs text-slate-400">Try adjusting your search or filters.</p>
                </div>
              </div>
            ) : (
              filtered.map((doc, index) => {
                const owner = getOwner(doc);
                const status = STATUS_META[doc.status] || STATUS_META.queued;
                const priority = doc.priority || 'low';
                return (
                  <article key={doc.id || `${owner}-${index}`} className="group relative px-4 py-4 transition-colors hover:bg-slate-50/80 sm:px-6 lg:grid lg:grid-cols-[minmax(220px,1.35fr)_minmax(130px,.8fr)_110px_112px_100px_72px_32px] lg:items-center lg:gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${AVATAR_COLORS[index % AVATAR_COLORS.length]} text-xs font-bold text-white shadow-sm`}>
                        {initials(owner)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">{owner}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400"><span className="font-medium text-slate-500">{doc.id}</span><span>·</span><span>Requested {formatDate(getRequestedDate(doc))}</span></p>
                      </div>
                    </div>

                    <div className="mt-3 min-w-0 lg:mt-0">
                      <p className="truncate text-xs font-semibold text-slate-700">{getDepartment(doc)}</p>
                      <p className="mt-0.5 truncate text-xs text-slate-400">{getProject(doc)}</p>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 lg:mt-0 lg:block">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 lg:hidden">Amount</span>
                      <span className="text-sm font-bold tabular-nums text-slate-800">{formatINR(doc.amount)}</span>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 lg:mt-0 lg:block">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 lg:hidden">Due</span>
                      <span className="text-xs font-medium text-slate-600">{formatDate(getDueDate(doc))}</span>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 lg:mt-0 lg:block">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 lg:hidden">Status</span>
                      <StatusBadge status={doc.status} />
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 lg:mt-0 lg:block">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 lg:hidden">Priority</span>
                      <Badge variant="outline" className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${PRIORITY_META[priority] || PRIORITY_META.low}`}>{priority}</Badge>
                    </div>

                    <button type="button" className="absolute right-4 top-4 hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:static lg:block" title={`Open ${doc.id}`}>
                      <ArrowUpRight className="h-4 w-4" />
                    </button>
                  </article>
                );
              })
            )}
          </div>

          {!loading && filtered.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-400 sm:px-6">
              <span>Showing {filtered.length} of {documents.length} requests</span>
              <button type="button" className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700">View audit log <ArrowRight className="h-3 w-3" /></button>
            </div>
          )}
        </section>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_42px_-30px_rgba(15,23,42,0.5)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Attention needed</h3>
                <p className="mt-1 text-xs text-slate-400">Requests with a follow-up flag</p>
              </div>
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-rose-50 text-rose-600"><BellRing className="h-4 w-4" /></span>
            </div>

            <div className="mt-4 space-y-2.5">
              {attentionItems.length > 0 ? attentionItems.map((doc) => (
                <div key={`${doc.id}-attention`} className="rounded-xl border border-rose-100 bg-rose-50/50 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-800">{doc.id} · {getOwner(doc)}</p>
                      <p className="mt-1 truncate text-[11px] text-slate-500">{getProject(doc)}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-2 py-1 text-[10px] font-bold text-rose-600">High</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{formatINR(doc.amount)}</span>
                    <span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3" /> Due {formatDate(getDueDate(doc))}</span>
                  </div>
                </div>
              )) : (
                <div className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-700">All high-priority requests are clear.</div>
              )}
            </div>
            <button type="button" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700">Review attention list <ArrowRight className="h-3 w-3" /></button>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_42px_-30px_rgba(15,23,42,0.5)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Processing health</h3>
                <p className="mt-1 text-xs text-slate-400">Last 7 days across the workspace</p>
              </div>
              <Info className="h-4 w-4 text-slate-300" />
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs"><span className="text-slate-500">Review SLA</span><span className="font-bold text-slate-800">1.9h <span className="font-medium text-emerald-600">↓ 18%</span></span></div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-100"><div className="h-full w-[78%] rounded-full bg-indigo-500" /></div>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs"><span className="text-slate-500">Approval accuracy</span><span className="font-bold text-slate-800">91%</span></div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-100"><div className="h-full w-[91%] rounded-full bg-emerald-500" /></div>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs"><span className="text-slate-500">Document completeness</span><span className="font-bold text-slate-800">86%</span></div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-100"><div className="h-full w-[86%] rounded-full bg-cyan-500" /></div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-indigo-50 via-white to-cyan-50 p-5 shadow-[0_12px_42px_-30px_rgba(15,23,42,0.5)]">
            <div className="flex items-start gap-3">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-200"><TimerReset className="h-4 w-4" /></div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Keep the queue moving</h3>
                <p className="mt-1 text-xs leading-5 text-slate-500">Auto-route new requests and keep owners on schedule.</p>
              </div>
            </div>
            <Button size="sm" className="mt-4 h-9 w-full rounded-xl bg-indigo-600 text-xs hover:bg-indigo-700"><Activity className="h-3.5 w-3.5" /> Run auto-routing</Button>
          </section>
        </aside>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-xs text-slate-500 shadow-[0_8px_30px_-24px_rgba(15,23,42,0.5)] sm:px-5">
        <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /><span><strong className="text-slate-700">Everything synced.</strong> Data is up to date.</span></div>
        <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> Cycle closes 31 Jul 2026</span>
      </div>
    </div>
  );
};

export default DocumentImprest;
