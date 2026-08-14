import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, AlertTriangle, ArrowUpRight, Building2, CheckCircle2, Clock3,
  IndianRupee, MapPin, ShieldAlert, TrendingUp, UserPlus, Users,
} from 'lucide-react';
import { api } from '@/api/client';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { StatCard } from '@/components/StatCard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatINR, formatDate, formatDateTime } from '@/lib/format';

const HEALTH_META = {
  disabled: 'border-red-300 text-red-600',
  expired: 'border-red-300 text-red-600',
  payment_pending: 'border-amber-300 text-amber-700',
  renewal_urgent: 'border-amber-300 text-amber-700',
  renewal: 'border-amber-300 text-amber-700',
  onboarding: 'border-violet-300 text-violet-700',
  capacity: 'border-blue-300 text-blue-700',
  healthy: 'border-emerald-300 text-emerald-600',
};

const HealthBadge = ({ health }) => (
  <Badge variant="outline" className={HEALTH_META[health?.status] || HEALTH_META.healthy}>
    {health?.label || 'Healthy'}
  </Badge>
);

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api.get('/owner/operations'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="space-y-2"><Skeleton className="h-7 w-52" /><Skeleton className="h-4 w-80" /></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}</div>
        <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-80 rounded-xl" /><Skeleton className="h-80 rounded-xl" /></div>
      </div>
    );
  }

  const stats = data?.stats || {};
  const attention = data?.attention || [];
  const recent = data?.recent_signups || [];
  const activity = data?.activity || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Platform operations</h2>
          <p className="text-sm text-muted-foreground">Know which tenants need action before they contact support.</p>
        </div>
        <Button asChild size="sm" className="gap-1.5">
          <Link to="/register"><UserPlus className="h-4 w-4" /> Register company</Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard icon={Building2} label="Organizations" value={stats.total_organizations} hint={`${stats.active_organizations || 0} active`} />
        <StatCard icon={IndianRupee} label="MRR" value={formatINR(stats.mrr_inr)} hint={`${stats.subscribed_organizations || 0} paying`} tone="success" />
        <StatCard icon={Users} label="Total users" value={stats.total_users} />
        <StatCard icon={MapPin} label="Total sites" value={stats.total_sites} hint={`${stats.signups_last_30d || 0} signups / 30d`} tone="warning" />
        <StatCard icon={Clock3} label="Renewals ≤ 7d" value={stats.expiring_7d} hint={`${stats.expiring_30d || 0} due within 30d`} tone="warning" />
        <StatCard icon={ShieldAlert} label="Expired" value={stats.expired_subscriptions} hint={`${stats.pending_payments || 0} payments pending`} tone="danger" />
        <StatCard icon={AlertTriangle} label="Near limits" value={stats.capacity_risks} hint="Sites or users at 80%+" tone="danger" />
        <StatCard icon={CheckCircle2} label="KYC pending" value={stats.kyc_pending} hint="Company onboarding" tone="success" />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card className="border-border/60">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base"><AlertTriangle className="h-4 w-4 text-amber-500" /> Needs attention</CardTitle>
              <CardDescription>Billing, access and onboarding risks across tenants</CardDescription>
            </div>
            <Badge variant="outline" className={attention.length ? 'border-amber-300 text-amber-700' : 'border-emerald-300 text-emerald-600'}>{attention.length}</Badge>
          </CardHeader>
          <CardContent className="space-y-1">
            {attention.length === 0 ? (
              <div className="flex items-center gap-2 py-8 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" /> All organizations look healthy.</div>
            ) : attention.map((org) => (
              <Link key={org.id} to={`/companies/${org.id}`} className="flex items-center justify-between gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-muted/60">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{org.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{org.health.reasons.join(' · ')}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2"><HealthBadge health={org.health} /><ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" /></div>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base"><Activity className="h-4 w-4 text-primary" /> Owner activity</CardTitle>
              <CardDescription>Recent changes made from this panel</CardDescription>
            </div>
            <Link to="/companies" className="text-xs font-medium text-primary hover:underline">View companies</Link>
          </CardHeader>
          <CardContent className="space-y-1">
            {activity.length === 0 ? (
              <p className="py-8 text-sm text-muted-foreground">No owner actions recorded yet.</p>
            ) : activity.slice(0, 6).map((item) => (
              <div key={item.id} className="flex items-start gap-3 rounded-lg px-3 py-2.5">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Activity className="h-3.5 w-3.5" /></div>
                <div className="min-w-0 flex-1"><p className="text-sm">{item.summary}</p><p className="text-xs text-muted-foreground">{item.actor_name || 'Platform owner'} · {formatDateTime(item.created_at)}</p></div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/60">
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
          <div><CardTitle className="text-base">Recent signups</CardTitle><CardDescription>Latest organizations to join the platform</CardDescription></div>
          <Button asChild variant="ghost" size="sm" className="gap-1 text-primary"><Link to="/companies">View all <ArrowUpRight className="h-3.5 w-3.5" /></Link></Button>
        </CardHeader>
        <CardContent className="space-y-1">
          {recent.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No organizations yet — register the first one.</p> : recent.map((org) => (
            <Link key={org.id} to={`/companies/${org.id}`} className="flex items-center justify-between gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-muted/60">
              <div className="flex min-w-0 items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Building2 className="h-4 w-4" /></div><div className="min-w-0"><p className="truncate text-sm font-medium">{org.name}</p><p className="truncate text-xs text-muted-foreground">{org.super_admin_email || 'No admin yet'} · Joined {formatDate(org.created_at)}</p></div></div>
              <div className="flex shrink-0 items-center gap-2">{org.plan_name ? <Badge variant="outline" className="border-primary/30 text-primary">{org.plan_name}</Badge> : <Badge variant="outline" className="border-amber-300 text-amber-600">Unpaid</Badge>}<HealthBadge health={org.health} /></div>
            </Link>
          ))}
        </CardContent>
      </Card>

      <Card className="border-border/60 bg-gradient-to-br from-primary/5 to-transparent">
        <CardContent className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><TrendingUp className="h-5 w-5" /></div><div><p className="text-sm font-semibold">Want the full growth picture?</p><p className="text-xs text-muted-foreground">Signups, revenue trend and plan distribution</p></div></div>
          <Button asChild variant="outline" size="sm"><Link to="/analytics">Open Analytics</Link></Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default Dashboard;
