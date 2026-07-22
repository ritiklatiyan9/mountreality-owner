import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, IndianRupee, Users, MapPin, ArrowUpRight, UserPlus, TrendingUp } from 'lucide-react';
import { api } from '@/api/client';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { StatCard } from '@/components/StatCard';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatINR, formatDate } from '@/lib/format';

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, orgsRes] = await Promise.all([
        api.get('/owner/stats'),
        api.get('/owner/organizations'),
      ]);
      setStats(statsRes);
      setRecent(orgsRes.organizations.slice(0, 6));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Platform overview</h2>
          <p className="text-sm text-muted-foreground">Real-time snapshot across every organization</p>
        </div>
        <Button asChild size="sm" className="gap-1.5">
          <Link to="/register"><UserPlus className="h-4 w-4" /> Register company</Link>
        </Button>
      </div>

      {loading && !stats ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={Building2} label="Organizations" value={stats.total_organizations} hint={`${stats.active_organizations} active`} />
          <StatCard icon={IndianRupee} label="MRR" value={formatINR(stats.mrr_inr)} hint={`${stats.subscribed_organizations} paying`} tone="success" />
          <StatCard icon={Users} label="Total users" value={stats.total_users} />
          <StatCard icon={MapPin} label="Total sites" value={stats.total_sites} hint={`${stats.signups_last_30d} signups / 30d`} tone="warning" />
        </div>
      )}

      <Card className="border-border/60">
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="text-base">Recent signups</CardTitle>
            <CardDescription>Latest organizations to join the platform</CardDescription>
          </div>
          <Button asChild variant="ghost" size="sm" className="gap-1 text-primary">
            <Link to="/companies">View all <ArrowUpRight className="h-3.5 w-3.5" /></Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-1">
          {loading && recent.length === 0 && (
            Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)
          )}
          {!loading && recent.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">No organizations yet — register the first one.</p>
          )}
          {recent.map((org) => (
            <Link
              key={org.id}
              to={`/companies/${org.id}`}
              className="flex items-center justify-between gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-muted/60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{org.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{org.super_admin_email || 'No admin yet'} · Joined {formatDate(org.created_at)}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {org.plan_name ? (
                  <Badge variant="outline" className="border-primary/30 text-primary">{org.plan_name}</Badge>
                ) : (
                  <Badge variant="outline" className="border-amber-300 text-amber-600">Unpaid</Badge>
                )}
                {org.is_active
                  ? <Badge variant="outline" className="border-emerald-300 text-emerald-600">Active</Badge>
                  : <Badge variant="outline" className="border-red-300 text-red-600">Disabled</Badge>}
              </div>
            </Link>
          ))}
        </CardContent>
      </Card>

      <Card className="border-border/60 bg-gradient-to-br from-primary/5 to-transparent">
        <CardContent className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold">Want the full growth picture?</p>
              <p className="text-xs text-muted-foreground">Signups, revenue trend and plan distribution</p>
            </div>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/analytics">Open Analytics</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default Dashboard;
