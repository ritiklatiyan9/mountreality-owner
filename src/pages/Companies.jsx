import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Search, Building2, ShieldCheck, ShieldOff, CalendarPlus, Eye, UserPlus,
  MoreHorizontal, CircleSlash, CreditCard, X,
} from 'lucide-react';
import { api } from '@/api/client';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import ExtendDialog from '@/components/ExtendDialog';
import { formatINR, formatDate, initials } from '@/lib/format';
import { cn } from '@/lib/utils';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All', icon: Building2, tone: 'primary' },
  { value: 'active', label: 'Active', icon: ShieldCheck, tone: 'success' },
  { value: 'unpaid', label: 'Unpaid', icon: CreditCard, tone: 'warning' },
  { value: 'disabled', label: 'Disabled', icon: CircleSlash, tone: 'danger' },
];

const matchesStatus = (org, status) =>
  status === 'all' ? true
    : status === 'disabled' ? !org.is_active
      : status === 'unpaid' ? !org.plan_name
        : org.is_active && !!org.plan_name;

/** Renewal urgency for the "Valid till" column — expired, inside 14 days, or comfortable. */
const expiryTone = (date) => {
  if (!date) return 'none';
  const ms = new Date(date).getTime() - Date.now();
  if (Number.isNaN(ms)) return 'none';
  if (ms <= 0) return 'expired';
  if (ms <= 14 * 86400000) return 'soon';
  return 'ok';
};

const TILE_TONES = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-emerald-50 text-emerald-600',
  warning: 'bg-amber-50 text-amber-600',
  danger: 'bg-red-50 text-red-600',
};

const StatusPill = ({ active }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium',
      active
        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
        : 'border-red-200 bg-red-50 text-red-700'
    )}
  >
    <span className={cn('h-1.5 w-1.5 rounded-full', active ? 'bg-emerald-500' : 'bg-red-500')} />
    {active ? 'Active' : 'Disabled'}
  </span>
);

const Companies = () => {
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [extendOrg, setExtendOrg] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { organizations } = await api.get('/owner/organizations');
      setOrgs(organizations);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const toggleOrg = async (org) => {
    try {
      const data = await api.patch(`/owner/organizations/${org.id}`, { is_active: !org.is_active });
      setOrgs((list) => list.map((o) => (o.id === org.id ? { ...o, is_active: !org.is_active } : o)));
      toast.success(data.message);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const counts = useMemo(() => ({
    all: orgs.length,
    active: orgs.filter((o) => matchesStatus(o, 'active')).length,
    unpaid: orgs.filter((o) => matchesStatus(o, 'unpaid')).length,
    disabled: orgs.filter((o) => matchesStatus(o, 'disabled')).length,
  }), [orgs]);

  const filtered = useMemo(() => orgs.filter((o) => {
    const q = query.trim().toLowerCase();
    const matchesQuery = !q ||
      o.name?.toLowerCase().includes(q) ||
      o.super_admin_email?.toLowerCase().includes(q);
    return matchesQuery && matchesStatus(o, status);
  }), [orgs, query, status]);

  const isFiltered = Boolean(query.trim()) || status !== 'all';

  return (
    <div className="space-y-6">
      {/* ---------- Page header ---------- */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Companies</h2>
          <p className="text-sm text-muted-foreground">
            Manage every organization on the platform — plans, limits and access.
          </p>
        </div>
        <Button asChild size="sm" className="gap-1.5">
          <Link to="/register"><UserPlus className="h-4 w-4" /> Register company</Link>
        </Button>
      </div>

      {/* ---------- Summary tiles (double as status filters) ---------- */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STATUS_OPTIONS.map(({ value, label, icon: Icon, tone }) => {
          const selected = status === value;
          return (
            <button key={value} type="button" onClick={() => setStatus(value)} className="text-left">
              <Card
                className={cn(
                  'transition-colors hover:border-primary/40',
                  selected ? 'border-primary/60 bg-primary/[0.03] shadow-sm' : 'border-border/60'
                )}
              >
                <CardContent className="flex items-center gap-3 p-4">
                  <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', TILE_TONES[tone])}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-2xl font-bold leading-none tracking-tight">
                      {loading ? '—' : counts[value]}
                    </p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{label}</p>
                  </div>
                </CardContent>
              </Card>
            </button>
          );
        })}
      </div>

      {/* ---------- Table ---------- */}
      <Card className="border-border/60 overflow-hidden">
        <div className="flex flex-col gap-3 border-b bg-muted/30 p-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs value={status} onValueChange={setStatus}>
            <TabsList>
              {STATUS_OPTIONS.map((o) => (
                <TabsTrigger key={o.value} value={o.value} className="text-xs sm:text-sm">
                  {o.label}
                  <span className="ml-1.5 text-muted-foreground">{loading ? '' : counts[o.value]}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <div className="flex items-center gap-2">
            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search company or admin email…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-9 bg-card pl-9"
              />
            </div>
            {isFiltered && (
              <Button
                variant="ghost" size="sm" className="h-9 shrink-0 gap-1 text-muted-foreground"
                onClick={() => { setQuery(''); setStatus('all'); }}
              >
                <X className="h-3.5 w-3.5" /> Clear
              </Button>
            )}
          </div>
        </div>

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
                    <TableHead className="py-3 pl-4">Company</TableHead>
                    <TableHead className="py-3">Super admin</TableHead>
                    <TableHead className="py-3">Plan</TableHead>
                    <TableHead className="py-3">Valid till</TableHead>
                    <TableHead className="py-3">Sites</TableHead>
                    <TableHead className="py-3 text-center">Users</TableHead>
                    <TableHead className="py-3">Status</TableHead>
                    <TableHead className="py-3 pr-4 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={8} className="py-16 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                          <Building2 className="h-6 w-6 text-muted-foreground/60" />
                        </div>
                        <p className="mt-3 text-sm font-medium">No companies found</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {isFiltered
                            ? 'No organization matches the current filters.'
                            : 'Register the first organization to get started.'}
                        </p>
                        {isFiltered && (
                          <Button
                            variant="outline" size="sm" className="mt-4"
                            onClick={() => { setQuery(''); setStatus('all'); }}
                          >
                            Clear filters
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )}

                  {filtered.map((org) => {
                    const tone = expiryTone(org.current_period_end);
                    const pct = org.site_limit
                      ? Math.min(100, Math.round((org.site_count / org.site_limit) * 100))
                      : 0;
                    return (
                      <TableRow key={org.id} className="group">
                        {/* Company */}
                        <TableCell className="py-3 pl-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">
                              {initials(org.name)}
                            </div>
                            <div className="min-w-0">
                              <Link
                                to={`/companies/${org.id}`}
                                className="block truncate font-medium underline-offset-2 hover:text-primary hover:underline"
                              >
                                {org.name}
                              </Link>
                              <p className="text-xs text-muted-foreground">Joined {formatDate(org.created_at)}</p>
                            </div>
                          </div>
                        </TableCell>

                        {/* Super admin */}
                        <TableCell className="py-3">
                          <p className="text-sm">{org.super_admin_name || '—'}</p>
                          <p className="text-xs text-muted-foreground">{org.super_admin_email || 'No admin yet'}</p>
                        </TableCell>

                        {/* Plan */}
                        <TableCell className="py-3">
                          {org.plan_name ? (
                            <>
                              <Badge variant="secondary" className="font-medium">{org.plan_name}</Badge>
                              <p className="mt-1 text-xs text-muted-foreground">{formatINR(org.price_inr)}/mo</p>
                            </>
                          ) : (
                            <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
                              Unpaid
                            </Badge>
                          )}
                        </TableCell>

                        {/* Valid till */}
                        <TableCell className="py-3">
                          <p className={cn(
                            'text-sm',
                            tone === 'expired' && 'font-medium text-red-600',
                            tone === 'soon' && 'font-medium text-amber-600'
                          )}>
                            {formatDate(org.current_period_end)}
                          </p>
                          {tone === 'expired' && <p className="text-xs text-red-500">Expired</p>}
                          {tone === 'soon' && <p className="text-xs text-amber-500">Renews soon</p>}
                        </TableCell>

                        {/* Sites */}
                        <TableCell className="py-3">
                          <p className="text-sm tabular-nums">
                            {org.site_count}
                            {org.site_limit ? <span className="text-muted-foreground">/{org.site_limit}</span> : null}
                          </p>
                          {org.site_limit ? (
                            <div className="mt-1 h-1 w-14 overflow-hidden rounded-full bg-secondary">
                              <div
                                className={cn('h-full rounded-full', pct >= 100 ? 'bg-red-500' : 'bg-primary')}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          ) : null}
                        </TableCell>

                        {/* Users */}
                        <TableCell className="py-3 text-center text-sm tabular-nums">{org.user_count}</TableCell>

                        {/* Status */}
                        <TableCell className="py-3"><StatusPill active={org.is_active} /></TableCell>

                        {/* Actions */}
                        <TableCell className="py-3 pr-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button variant="outline" size="sm" className="h-8" onClick={() => setExtendOrg(org)}>
                              <CalendarPlus className="h-3.5 w-3.5 sm:mr-1.5" />
                              <span className="hidden sm:inline">Extend</span>
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${org.name}`}>
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-44">
                                <DropdownMenuItem asChild>
                                  <Link to={`/companies/${org.id}`}><Eye className="mr-2 h-4 w-4" /> View details</Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => setExtendOrg(org)}>
                                  <CalendarPlus className="mr-2 h-4 w-4" /> Extend plan
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => toggleOrg(org)}
                                  className={org.is_active ? 'text-destructive focus:text-destructive' : ''}
                                >
                                  {org.is_active
                                    ? <><ShieldOff className="mr-2 h-4 w-4" /> Disable</>
                                    : <><ShieldCheck className="mr-2 h-4 w-4" /> Enable</>}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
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
            Showing {filtered.length} of {orgs.length} organization{orgs.length === 1 ? '' : 's'}
          </div>
        )}
      </Card>

      {extendOrg && (
        <ExtendDialog
          org={extendOrg}
          onClose={() => setExtendOrg(null)}
          onDone={() => { setExtendOrg(null); load(); }}
        />
      )}
    </div>
  );
};

export default Companies;
