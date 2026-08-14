import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Search, Building2, ShieldCheck, ShieldOff, CalendarPlus, Eye, UserPlus } from 'lucide-react';
import { api } from '@/api/client';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import ExtendDialog from '@/components/ExtendDialog';
import { formatINR, formatDate } from '@/lib/format';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'disabled', label: 'Disabled' },
  { value: 'unpaid', label: 'Unpaid' },
];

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

  const filtered = useMemo(() => orgs.filter((o) => {
    const matchesQuery = !query.trim() ||
      o.name?.toLowerCase().includes(query.toLowerCase()) ||
      o.super_admin_email?.toLowerCase().includes(query.toLowerCase());
    const matchesStatus =
      status === 'all' ? true :
      status === 'disabled' ? !o.is_active :
      status === 'unpaid' ? !o.plan_name :
      o.is_active && !!o.plan_name;
    return matchesQuery && matchesStatus;
  }), [orgs, query, status]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Companies</h2>
          <p className="text-sm text-muted-foreground">{orgs.length} organization{orgs.length === 1 ? '' : 's'} on the platform</p>
        </div>
        <Button asChild size="sm" className="gap-1.5">
          <Link to="/register"><UserPlus className="h-4 w-4" /> Register company</Link>
        </Button>
      </div>

      <Card className="border-border/60">
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">All organizations</CardTitle>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search company or email…" value={query} onChange={(e) => setQuery(e.target.value)} className="h-9 pl-9" />
            </div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-9 w-full sm:w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-6">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Company</TableHead>
                    <TableHead>Super Admin</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Valid till</TableHead>
                    <TableHead className="text-center">Sites</TableHead>
                    <TableHead className="text-center">Users</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="py-14 text-center text-sm text-muted-foreground">
                        <Building2 className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                        No organizations match this filter.
                      </TableCell>
                    </TableRow>
                  )}
                  {filtered.map((org) => (
                    <TableRow key={org.id}>
                      <TableCell>
                        <Link to={`/companies/${org.id}`} className="font-medium hover:text-primary hover:underline underline-offset-2">
                          {org.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {org.subdomain ? `${org.subdomain}.mountreality.com · ` : ''}Joined {formatDate(org.created_at)}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm">{org.super_admin_name || '—'}</p>
                        <p className="text-xs text-muted-foreground">{org.super_admin_email || ''}</p>
                      </TableCell>
                      <TableCell>
                        {org.plan_name ? (
                          <>
                            <p className="text-sm font-medium">{org.plan_name}</p>
                            <p className="text-xs text-muted-foreground">{formatINR(org.price_inr)}/mo</p>
                          </>
                        ) : (
                          <Badge variant="outline" className="border-amber-300 text-amber-600">Unpaid</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">{formatDate(org.current_period_end)}</TableCell>
                      <TableCell className="text-center text-sm">{org.site_count}{org.site_limit ? `/${org.site_limit}` : ''}</TableCell>
                      <TableCell className="text-center text-sm">{org.user_count}</TableCell>
                      <TableCell>
                        {org.is_active
                          ? <Badge variant="outline" className="border-emerald-300 text-emerald-600">Active</Badge>
                          : <Badge variant="outline" className="border-red-300 text-red-600">Disabled</Badge>}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button asChild variant="ghost" size="icon" className="h-8 w-8" title="View details">
                            <Link to={`/companies/${org.id}`}><Eye className="h-3.5 w-3.5" /></Link>
                          </Button>
                          <Button variant="outline" size="sm" className="h-8" onClick={() => setExtendOrg(org)} title="Extend subscription">
                            <CalendarPlus className="h-3.5 w-3.5 sm:mr-1.5" />
                            <span className="hidden sm:inline">Extend</span>
                          </Button>
                          <Button
                            variant={org.is_active ? 'destructive' : 'default'} size="sm" className="h-8"
                            onClick={() => toggleOrg(org)}
                          >
                            {org.is_active
                              ? <><ShieldOff className="h-3.5 w-3.5 sm:mr-1.5" /><span className="hidden sm:inline">Disable</span></>
                              : <><ShieldCheck className="h-3.5 w-3.5 sm:mr-1.5" /><span className="hidden sm:inline">Enable</span></>}
                          </Button>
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
