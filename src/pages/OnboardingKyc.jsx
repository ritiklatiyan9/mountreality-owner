import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Search, ShieldCheck, ShieldX, Clock, FileQuestion, X, MapPin,
  Phone, Mail, Building2, Loader2, Eye, BadgeCheck,
} from 'lucide-react';
import { api } from '@/api/client';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { formatDateTime, formatDate, initials } from '@/lib/format';
import { cn } from '@/lib/utils';

const STATUS_META = {
  submitted:   { label: 'Needs review', pill: 'border-indigo-200 bg-indigo-50 text-indigo-700', dot: 'bg-indigo-500', icon: Clock, tone: 'primary' },
  pending:     { label: 'Awaiting tenant', pill: 'border-amber-200 bg-amber-50 text-amber-700', dot: 'bg-amber-500', icon: Clock, tone: 'warning' },
  not_started: { label: 'Not started', pill: 'border-slate-200 bg-slate-50 text-slate-600', dot: 'bg-slate-400', icon: FileQuestion, tone: 'primary' },
  verified:    { label: 'Verified', pill: 'border-emerald-200 bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500', icon: ShieldCheck, tone: 'success' },
  rejected:    { label: 'Rejected', pill: 'border-red-200 bg-red-50 text-red-700', dot: 'bg-red-500', icon: ShieldX, tone: 'danger' },
};

const TILES = [
  { value: 'all', label: 'All', icon: Building2, tone: 'bg-primary/10 text-primary' },
  { value: 'submitted', label: 'Needs review', icon: Clock, tone: 'bg-indigo-50 text-indigo-600' },
  { value: 'verified', label: 'Verified', icon: ShieldCheck, tone: 'bg-emerald-50 text-emerald-600' },
  { value: 'rejected', label: 'Rejected', icon: ShieldX, tone: 'bg-red-50 text-red-600' },
];

const StatusPill = ({ status }) => {
  const meta = STATUS_META[status] || STATUS_META.not_started;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium', meta.pill)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />
      {meta.label}
    </span>
  );
};

const Field = ({ label, value, icon: Icon }) => (
  <div>
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className="mt-0.5 flex items-start gap-1.5 text-sm">
      {Icon && <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
      <span className={cn(!value && 'text-muted-foreground/60')}>{value || 'Not provided'}</span>
    </p>
  </div>
);

const OnboardingKyc = () => {
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({ total: 0 });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [active, setActive] = useState(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/owner/kyc');
      setRecords(data.records);
      setSummary(data.summary);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const filtered = useMemo(() => records.filter((r) => {
    const q = query.trim().toLowerCase();
    const matchesQuery = !q ||
      r.organization_name?.toLowerCase().includes(q) ||
      r.company_name?.toLowerCase().includes(q) ||
      r.super_admin_email?.toLowerCase().includes(q) ||
      r.gst_number?.toLowerCase().includes(q);
    return matchesQuery && (status === 'all' || r.status === status);
  }), [records, query, status]);

  const isFiltered = Boolean(query.trim()) || status !== 'all';

  const openReview = (record) => { setActive(record); setNote(record.review_note || ''); };

  const decide = async (decision) => {
    if (decision === 'rejected' && !note.trim()) {
      toast.error('Add a note explaining what the tenant must fix.');
      return;
    }
    setSaving(true);
    try {
      const data = await api.patch(`/owner/kyc/${active.organization_id}`, {
        status: decision,
        review_note: note.trim() || undefined,
      });
      toast.success(data.message);
      setActive(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ---------- Header ---------- */}
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Onboarding &amp; KYC</h2>
        <p className="text-sm text-muted-foreground">
          Review the company details each tenant submits before their account is fully trusted.
        </p>
      </div>

      {/* ---------- Summary tiles ---------- */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {TILES.map(({ value, label, icon: Icon, tone }) => (
          <button key={value} type="button" onClick={() => setStatus(value)} className="text-left">
            <Card className={cn('transition-colors hover:border-primary/40',
              status === value ? 'border-primary/60 bg-primary/[0.03] shadow-sm' : 'border-border/60')}>
              <CardContent className="flex items-center gap-3 p-4">
                <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', tone)}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-2xl font-bold leading-none tracking-tight">
                    {loading ? '—' : (value === 'all' ? summary.total : (summary[value] || 0))}
                  </p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{label}</p>
                </div>
              </CardContent>
            </Card>
          </button>
        ))}
      </div>

      {/* ---------- Table ---------- */}
      <Card className="overflow-hidden border-border/60">
        <div className="flex flex-col gap-3 border-b bg-muted/30 p-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs value={status} onValueChange={setStatus}>
            <TabsList>
              <TabsTrigger value="all" className="text-xs sm:text-sm">All</TabsTrigger>
              <TabsTrigger value="submitted" className="text-xs sm:text-sm">Needs review</TabsTrigger>
              <TabsTrigger value="pending" className="text-xs sm:text-sm">Awaiting</TabsTrigger>
              <TabsTrigger value="verified" className="text-xs sm:text-sm">Verified</TabsTrigger>
              <TabsTrigger value="rejected" className="text-xs sm:text-sm">Rejected</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex items-center gap-2">
            <div className="relative w-full lg:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search company, email or GST…"
                value={query} onChange={(e) => setQuery(e.target.value)}
                className="h-9 bg-card pl-9"
              />
            </div>
            {isFiltered && (
              <Button variant="ghost" size="sm" className="h-9 shrink-0 gap-1 text-muted-foreground"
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
                    <TableHead className="py-3 pl-4">Organization</TableHead>
                    <TableHead className="py-3">Contact</TableHead>
                    <TableHead className="py-3">GST</TableHead>
                    <TableHead className="py-3">Submitted</TableHead>
                    <TableHead className="py-3">Status</TableHead>
                    <TableHead className="py-3 pr-4 text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={6} className="py-16 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                          <BadgeCheck className="h-6 w-6 text-muted-foreground/60" />
                        </div>
                        <p className="mt-3 text-sm font-medium">Nothing here</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {isFiltered ? 'No organization matches these filters.' : 'No organizations yet.'}
                        </p>
                      </TableCell>
                    </TableRow>
                  )}

                  {filtered.map((r) => (
                    <TableRow key={r.organization_id}>
                      <TableCell className="py-3 pl-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">
                            {initials(r.organization_name)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{r.organization_name}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {r.company_name && r.company_name !== r.organization_name
                                ? r.company_name
                                : `Joined ${formatDate(r.organization_created_at)}`}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        <p className="text-sm">{r.super_admin_name || '—'}</p>
                        <p className="text-xs text-muted-foreground">{r.super_admin_email || 'No admin yet'}</p>
                      </TableCell>
                      <TableCell className="py-3 text-sm">
                        {r.gst_number || <span className="text-muted-foreground/60">—</span>}
                      </TableCell>
                      <TableCell className="py-3 text-sm">
                        {r.submitted_at ? formatDate(r.submitted_at) : <span className="text-muted-foreground/60">—</span>}
                      </TableCell>
                      <TableCell className="py-3"><StatusPill status={r.status} /></TableCell>
                      <TableCell className="py-3 pr-4 text-right">
                        <Button
                          variant={r.status === 'submitted' ? 'default' : 'outline'}
                          size="sm" className="h-8 gap-1.5"
                          disabled={r.status === 'not_started'}
                          onClick={() => openReview(r)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {r.status === 'submitted' ? 'Review' : 'View'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>

        {!loading && filtered.length > 0 && (
          <div className="border-t bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
            Showing {filtered.length} of {records.length} organization{records.length === 1 ? '' : 's'}
          </div>
        )}
      </Card>

      {/* ---------- Review dialog ---------- */}
      <Dialog open={Boolean(active)} onOpenChange={(open) => !open && setActive(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          {active && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {active.organization_name}
                  <StatusPill status={active.status} />
                </DialogTitle>
                <DialogDescription>
                  {active.submitted_at
                    ? `Submitted ${formatDateTime(active.submitted_at)}`
                    : 'The tenant has not submitted these details yet.'}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Registered company name" value={active.company_name} icon={Building2} />
                  <Field label="GST number" value={active.gst_number} />
                  <Field label="Director" value={active.director_name} />
                  <Field label="Director phone" value={active.director_phone} icon={Phone} />
                </div>

                <Separator />

                <Field label="Registered address" value={active.registered_address} icon={MapPin} />
                <Field
                  label="Communication address"
                  value={active.same_as_registered ? 'Same as registered address' : active.communication_address}
                  icon={MapPin}
                />
                {active.registered_lat && active.registered_lng && (
                  <p className="text-xs text-muted-foreground">
                    Pinned at {Number(active.registered_lat).toFixed(5)}, {Number(active.registered_lng).toFixed(5)}
                  </p>
                )}

                <Separator />

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Super admin" value={active.super_admin_name} />
                  <Field label="Super admin email" value={active.super_admin_email} icon={Mail} />
                </div>

                {active.verified_at && (
                  <p className="text-xs text-emerald-600">Verified {formatDateTime(active.verified_at)}</p>
                )}

                <div className="space-y-2">
                  <Label htmlFor="review_note">
                    Review note {active.status !== 'verified' && <span className="text-muted-foreground">(required to reject)</span>}
                  </Label>
                  <textarea
                    id="review_note"
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    disabled={saving || active.status === 'pending' || active.status === 'not_started'}
                    placeholder="What does the tenant need to correct?"
                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>

                {(active.status === 'pending' || active.status === 'not_started') && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">
                    This organization has not submitted its KYC details yet, so there is nothing to approve.
                  </p>
                )}
              </div>

              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={() => setActive(null)} disabled={saving}>Close</Button>
                <Button
                  variant="destructive"
                  disabled={saving || active.status === 'pending' || active.status === 'not_started'}
                  onClick={() => decide('rejected')}
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldX className="h-4 w-4" />} Reject
                </Button>
                <Button
                  disabled={saving || active.status === 'pending' || active.status === 'not_started'}
                  onClick={() => decide('verified')}
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} Verify
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OnboardingKyc;
