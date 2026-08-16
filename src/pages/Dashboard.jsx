import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2, IndianRupee, Users, MapPin, ArrowUpRight, UserPlus, TrendingUp,
  Clock3, CreditCard, CircleSlash, CheckCircle2, ArrowRight,
} from 'lucide-react';
import { api } from '@/api/client';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { StatCard } from '@/components/StatCard';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatINR, formatDate, daysLeft, initials } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Reserved status treatments — each ships with an icon and a text label, never colour alone. */
const ATTENTION_META = {
  disabled: { rank: 0, icon: CircleSlash, label: 'Disabled', tone: 'border-red-200 bg-red-50/60', text: 'text-red-700' },
  unpaid:   { rank: 1, icon: CreditCard,  label: 'No active plan', tone: 'border-amber-200 bg-amber-50/60', text: 'text-amber-700' },
  expired:  { rank: 2, icon: Clock3,      label: 'Plan expired', tone: 'border-red-200 bg-red-50/60', text: 'text-red-700' },
  expiring: { rank: 3, icon: Clock3,      label: 'Expiring soon', tone: 'border-amber-200 bg-amber-50/60', text: 'text-amber-700' },
};

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, orgsRes] = await Promise.all([
        api.get('/owner/stats'),
        api.get('/owner/organizations'),
      ]);
      setStats(statsRes);
      setOrgs(orgsRes.organizations);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const recent = useMemo(() => orgs.slice(0, 6), [orgs]);

  /** Anything the owner may need to act on, most severe first. */
  const attention = useMemo(() => {
    const items = [];
    orgs.forEach((org) => {
      if (!org.is_active) {
        items.push({ kind: 'disabled', org });
      } else if (!org.plan_name) {
        items.push({ kind: 'unpaid', org });
      } else if (org.current_period_end) {
        const end = new Date(org.current_period_end).getTime();
        if (!Number.isNaN(end)) {
          if (end <= Date.now()) items.push({ kind: 'expired', org });
          else if (end - Date.now() <= 14 * 86400000) items.push({ kind: 'expiring', org });
        }
      }
    });
    return items.sort((a, b) => ATTENTION_META[a.kind].rank - ATTENTION_META[b.kind].rank);
  }, [orgs]);

  /** Magnitude across plans — one hue, identity carried by the row label. */
  const planMix = useMemo(() => {
    const total = orgs.length || 1;
    const map = new Map();
    orgs.forEach((org) => {
      const key = org.plan_name || 'No active plan';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return [...map.entries()]
      .map(([name, count]) => ({ name, count, pct: Math.round((count / total) * 100), unpaid: name === 'No active plan' }))
      .sort((a, b) => b.count - a.count);
  }, [orgs]);

  return (
    <div className="space-y-6">
      {/* ---------- Page header ---------- */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Platform overview</h2>
          <p className="text-sm text-muted-foreground">
            Real-time snapshot across every organization on the platform.
          </p>
        </div>
        <Button asChild size="sm" className="gap-1.5">
          <Link to="/register"><UserPlus className="h-4 w-4" /> Register company</Link>
        </Button>
      </div>

      {/* ---------- KPI row ---------- */}
      {loading && !stats ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={Building2} label="Organizations" value={stats.total_organizations} hint={`${stats.active_organizations} active`} />
          <StatCard icon={IndianRupee} label="MRR" value={formatINR(stats.mrr_inr)} hint={`${stats.subscribed_organizations} paying`} tone="success" />
          <StatCard icon={Users} label="Total users" value={stats.total_users} hint={`${stats.signups_last_30d} signups / 30d`} />
          <StatCard icon={MapPin} label="Total sites" value={stats.total_sites} tone="warning" />
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* ---------- Recent signups ---------- */}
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
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)
            )}

            {!loading && recent.length === 0 && (
              <div className="py-12 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                  <Building2 className="h-6 w-6 text-muted-foreground/60" />
                </div>
                <p className="mt-3 text-sm font-medium">No organizations yet</p>
                <p className="mt-1 text-sm text-muted-foreground">Register the first one to get started.</p>
                <Button asChild size="sm" className="mt-4 gap-1.5">
                  <Link to="/register"><UserPlus className="h-4 w-4" /> Register company</Link>
                </Button>
              </div>
            )}

            {recent.map((org) => (
              <Link
                key={org.id}
                to={`/companies/${org.id}`}
                className="flex items-center justify-between gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-muted/60"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">
                    {initials(org.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{org.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {org.super_admin_email || 'No admin yet'} · Joined {formatDate(org.created_at)}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {org.plan_name ? (
                    <Badge variant="secondary" className="hidden font-medium sm:inline-flex">{org.plan_name}</Badge>
                  ) : (
                    <Badge variant="outline" className="hidden border-amber-200 bg-amber-50 text-amber-700 sm:inline-flex">Unpaid</Badge>
                  )}
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium',
                      org.is_active
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-red-200 bg-red-50 text-red-700'
                    )}
                  >
                    <span className={cn('h-1.5 w-1.5 rounded-full', org.is_active ? 'bg-emerald-500' : 'bg-red-500')} />
                    {org.is_active ? 'Active' : 'Disabled'}
                  </span>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>

        {/* ---------- Side rail ---------- */}
        <div className="space-y-6">
          {/* Needs attention */}
          <Card className="border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Needs attention</CardTitle>
              <CardDescription>
                {loading ? 'Checking accounts…'
                  : attention.length === 0 ? 'Every account is healthy'
                    : `${attention.length} account${attention.length === 1 ? '' : 's'} to review`}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {loading && (
                Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-lg" />)
              )}

              {!loading && attention.length === 0 && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-sm text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  All plans active and paid.
                </div>
              )}

              {attention.slice(0, 5).map(({ kind, org }) => {
                const meta = ATTENTION_META[kind];
                const Icon = meta.icon;
                return (
                  <Link
                    key={`${kind}-${org.id}`}
                    to={`/companies/${org.id}`}
                    className={cn('flex items-center gap-3 rounded-lg border p-3 transition-opacity hover:opacity-80', meta.tone)}
                  >
                    <Icon className={cn('h-4 w-4 shrink-0', meta.text)} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{org.name}</p>
                      <p className={cn('truncate text-xs', meta.text)}>
                        {kind === 'expiring'
                          ? `Expires in ${daysLeft(org.current_period_end)} day${daysLeft(org.current_period_end) === 1 ? '' : 's'}`
                          : meta.label}
                      </p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  </Link>
                );
              })}

              {!loading && attention.length > 5 && (
                <Button asChild variant="ghost" size="sm" className="w-full text-muted-foreground">
                  <Link to="/companies">+{attention.length - 5} more in Companies</Link>
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Plan distribution — single hue, magnitude only */}
          <Card className="border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Plan distribution</CardTitle>
              <CardDescription>Across {orgs.length} organization{orgs.length === 1 ? '' : 's'}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              {loading && (
                Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-8 w-full rounded-lg" />)
              )}

              {!loading && planMix.length === 0 && (
                <p className="py-4 text-center text-sm text-muted-foreground">No organizations yet.</p>
              )}

              {planMix.map(({ name, count, pct, unpaid }) => (
                <div key={name}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate text-muted-foreground">{name}</span>
                    <span className="ml-2 shrink-0 font-medium tabular-nums">
                      {count} <span className="text-muted-foreground">· {pct}%</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div
                      className={cn('h-full rounded-full', unpaid ? 'bg-muted-foreground/40' : 'bg-primary')}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ---------- Analytics CTA ---------- */}
      <Card className="border-border/60 bg-gradient-to-br from-primary/5 to-transparent">
        <CardContent className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold">Want the full growth picture?</p>
              <p className="text-xs text-muted-foreground">Signups, revenue trend and plan distribution over time</p>
            </div>
          </div>
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link to="/analytics">Open Analytics <ArrowUpRight className="h-3.5 w-3.5" /></Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default Dashboard;
