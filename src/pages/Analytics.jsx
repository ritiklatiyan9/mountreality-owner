import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts';
import {
  TrendingUp, IndianRupee, Layers, CalendarCheck, Info,
  BarChart3, Table as TableIcon,
} from 'lucide-react';
import { api } from '@/api/client';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { StatCard } from '@/components/StatCard';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatINR } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * One accent hue across every plot: each chart carries a single series, so colour
 * does no identity work here and a categorical palette would be noise.
 * #5048E5 (--primary) validated against the light surface — lightness band, chroma
 * floor, CVD separation and 3:1 contrast all pass.
 */
const ACCENT = 'var(--primary)';

const AXIS_TICK = { fontSize: 11, fill: 'var(--muted-foreground)' };

const tooltipStyle = {
  borderRadius: 10,
  border: '1px solid var(--border)',
  background: 'var(--card)',
  fontSize: 12,
  boxShadow: '0 4px 16px rgba(15,23,42,0.08)',
};

/** Wraps a plot with a chart/table switch — the table keeps every value reachable. */
const ChartCard = ({ icon: Icon, title, description, table, children }) => {
  const [view, setView] = useState('chart');

  return (
    <Card className="border-border/60">
      <CardHeader className="flex-row items-start justify-between space-y-0 pb-2">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Icon className="h-4 w-4 text-primary" /> {title}
          </CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <div className="flex shrink-0 items-center rounded-lg border p-0.5">
          <Button
            variant="ghost" size="icon" aria-label="Chart view"
            className={cn('h-7 w-7', view === 'chart' && 'bg-secondary')}
            onClick={() => setView('chart')}
          >
            <BarChart3 className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost" size="icon" aria-label="Table view"
            className={cn('h-7 w-7', view === 'table' && 'bg-secondary')}
            onClick={() => setView('table')}
          >
            <TableIcon className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className={cn(view === 'chart' && 'pl-0', view === 'table' && 'px-0 pb-0')}>
        {view === 'chart' ? children : (
          <div className="max-h-[280px] overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {table.head.map((h, i) => (
                    <TableHead key={h} className={cn('py-2', i > 0 && 'text-right')}>{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {table.rows.map((row) => (
                  <TableRow key={row[0]}>
                    {row.map((cell, i) => (
                      <TableCell key={i} className={cn('py-2 text-sm', i > 0 && 'text-right tabular-nums')}>
                        {cell}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const Analytics = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/owner/analytics');
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const derived = useMemo(() => {
    if (!data) return null;

    const signups = data.signups.map((d) => ({
      day: new Date(d.day).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      signups: d.count,
    }));
    const revenue = data.revenue.map((d) => ({ month: d.month, revenue: d.revenue_inr }));

    const totalSignups = signups.reduce((a, d) => a + d.signups, 0);
    const peak = signups.reduce((best, d) => (d.signups > best.signups ? d : best), { day: '—', signups: 0 });
    const totalRevenue = revenue.reduce((a, d) => a + d.revenue, 0);
    const planTotal = data.plan_mix.reduce((a, p) => a + p.count, 0);

    const planMix = data.plan_mix
      .map((p) => ({ ...p, pct: Math.round((p.count / (planTotal || 1)) * 100) }))
      .sort((a, b) => b.count - a.count);

    return { signups, revenue, totalSignups, peak, totalRevenue, planTotal, planMix };
  }, [data]);

  if (loading || !derived) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
        <Skeleton className="h-80 w-full rounded-xl" />
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      </div>
    );
  }

  const { signups, revenue, totalSignups, peak, totalRevenue, planTotal, planMix } = derived;

  return (
    <div className="space-y-6">
      {/* ---------- Page header ---------- */}
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Analytics</h2>
        <p className="text-sm text-muted-foreground">Growth trends across the whole platform</p>
      </div>

      {/* ---------- Headline figures ---------- */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard icon={TrendingUp} label="Signups" value={totalSignups} hint="last 30 days" />
        <StatCard icon={CalendarCheck} label="Best day" value={peak.signups} hint={peak.signups > 0 ? peak.day : 'no signups yet'} tone="warning" />
        <StatCard icon={IndianRupee} label="Recorded revenue" value={formatINR(totalRevenue)} hint="last 6 months" tone="success" />
        <StatCard icon={Layers} label="Active subscriptions" value={planTotal} hint={`${planMix.length} plan${planMix.length === 1 ? '' : 's'} in use`} />
      </div>

      {totalRevenue === 0 && planTotal > 0 && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            <span className="font-medium">{planTotal} active subscription{planTotal === 1 ? '' : 's'}</span> but ₹0 recorded
            revenue — subscriptions created from the owner panel do not write an <code className="text-xs">amount_inr</code> value,
            so only Razorpay-completed payments appear in this chart.
          </AlertDescription>
        </Alert>
      )}

      {/* ---------- Signups trend ---------- */}
      <ChartCard
        icon={TrendingUp}
        title="Signups — last 30 days"
        description="New organizations created per day"
        table={{ head: ['Day', 'Signups'], rows: signups.map((d) => [d.day, d.signups]) }}
      >
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={signups} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="signupsFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={ACCENT} stopOpacity={0.14} />
                <stop offset="100%" stopColor={ACCENT} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="day" tick={AXIS_TICK} tickLine={false} axisLine={false} interval={4} />
            <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} width={28} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: 'var(--border)' }} />
            <Area
              type="monotone" dataKey="signups" name="Signups"
              stroke={ACCENT} strokeWidth={2} strokeLinecap="round"
              fill="url(#signupsFill)"
              activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--card)' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* ---------- Revenue ---------- */}
        <ChartCard
          icon={IndianRupee}
          title="Revenue — last 6 months"
          description="Subscription payments recorded per month"
          table={{ head: ['Month', 'Revenue'], rows: revenue.map((d) => [d.month, formatINR(d.revenue)]) }}
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={revenue} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="month" tick={AXIS_TICK} tickLine={false} axisLine={false} />
              <YAxis
                tick={AXIS_TICK} tickLine={false} axisLine={false} width={48}
                tickFormatter={(v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`)}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: 'var(--secondary)' }}
                formatter={(v) => [formatINR(v), 'Revenue']}
              />
              <Bar dataKey="revenue" name="Revenue" fill={ACCENT} radius={[4, 4, 0, 0]} maxBarSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* ---------- Plan distribution ---------- */}
        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="h-4 w-4 text-primary" /> Plan distribution
            </CardTitle>
            <CardDescription>Active subscriptions by plan</CardDescription>
          </CardHeader>
          <CardContent>
            {planMix.length === 0 ? (
              <div className="flex h-[240px] flex-col items-center justify-center text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                  <Layers className="h-6 w-6 text-muted-foreground/60" />
                </div>
                <p className="mt-3 text-sm font-medium">No paying customers yet</p>
                <p className="mt-1 text-sm text-muted-foreground">Plans appear here once a subscription is active.</p>
              </div>
            ) : (
              <div className="space-y-4 py-2">
                {planMix.map((plan) => (
                  <div key={plan.plan_name}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-medium">{plan.plan_name}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        <span className="font-medium text-foreground">{plan.count}</span> · {plan.pct}%
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${plan.pct}%` }} />
                    </div>
                  </div>
                ))}
                <p className="pt-1 text-xs text-muted-foreground">
                  {planTotal} active subscription{planTotal === 1 ? '' : 's'} across {planMix.length} plan{planMix.length === 1 ? '' : 's'}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Analytics;
