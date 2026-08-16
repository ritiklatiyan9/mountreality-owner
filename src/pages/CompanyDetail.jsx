import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeft, Building2, MapPin, Users, ShieldCheck, ShieldOff, CalendarPlus,
  Mail, Phone, Clock, Gauge, LifeBuoy, ScrollText, Database, CreditCard,
  KeyRound, AlertTriangle, Download, Monitor,
} from 'lucide-react';
import { api } from '@/api/client';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import ExtendDialog from '@/components/ExtendDialog';
import { formatINR, formatDate, formatDateTime, daysLeft, initials } from '@/lib/format';
import { cn } from '@/lib/utils';

const ROLE_LABEL = { super_admin: 'Super Admin', admin: 'Admin', sub_admin: 'Sub Admin', portal_user: 'Portal User', agent: 'Agent' };

/** Small labelled value used across the tabs. */
const Field = ({ label, value, icon: Icon, muted }) => (
  <div>
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className={cn('mt-0.5 flex items-center gap-1.5 text-sm', muted && !value && 'text-muted-foreground/60')}>
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
      {value || '—'}
    </p>
  </div>
);

const Empty = ({ icon: Icon, title, body }) => (
  <div className="py-12 text-center">
    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
      <Icon className="h-6 w-6 text-muted-foreground/60" />
    </div>
    <p className="mt-3 text-sm font-medium">{title}</p>
    {body && <p className="mt-1 text-sm text-muted-foreground">{body}</p>}
  </div>
);

const CompanyDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [extending, setExtending] = useState(false);
  const [tab, setTab] = useState('overview');

  // Each tab pulls from the module that owns that data, on first view only.
  const [extra, setExtra] = useState({});
  const [tabLoading, setTabLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api.get(`/owner/organizations/${id}`));
    } catch (err) {
      toast.error(err.message);
      navigate('/companies');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const loadTab = useCallback(async (key) => {
    if (extra[key]) return;
    setTabLoading(true);
    try {
      const fetchers = {
        subscription: () => api.get(`/owner/billing/${id}`),
        usage: () => api.get(`/owner/usage/${id}`),
        support: () => api.get(`/owner/support/tickets?organization_id=${id}`),
        security: () => api.get(`/owner/security/sessions?organization_id=${id}`),
        audit: () => api.get(`/owner/audit?organization_id=${id}&limit=50`),
        data: () => api.get('/owner/data'),
      };
      if (fetchers[key]) setExtra((e) => ({ ...e, [key]: 'loading' }));
      if (fetchers[key]) {
        const res = await fetchers[key]();
        setExtra((e) => ({ ...e, [key]: res }));
      }
    } catch (err) {
      toast.error(err.message);
      setExtra((e) => ({ ...e, [key]: { error: true } }));
    } finally {
      setTabLoading(false);
    }
  }, [id, extra]);

  useEffect(() => { loadTab(tab); }, [tab, loadTab]);

  const toggleOrg = async () => {
    try {
      const res = await api.patch(`/owner/organizations/${id}`, { is_active: !data.organization.is_active });
      toast.success(res.message);
      setData((d) => ({ ...d, organization: { ...d.organization, is_active: !d.organization.is_active } }));
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  const org = data.organization;
  const sub = data.current_subscription;
  const superAdmin = data.users.find((u) => u.role === 'super_admin');
  const activeSessions = data.users.reduce((a, u) => a + (u.active_sessions || 0), 0);
  const lastLogin = data.users.reduce(
    (max, u) => (u.last_login_at && (!max || u.last_login_at > max) ? u.last_login_at : max), null);

  const TabPane = ({ value, children }) => (
    <TabsContent value={value} className="mt-4">
      {extra[value] === 'loading' || (tabLoading && !extra[value])
        ? <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}</div>
        : children}
    </TabsContent>
  );

  return (
    <div className="space-y-6">
      {/* ---------- Header ---------- */}
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2 h-8 gap-1 text-muted-foreground">
          <Link to="/companies"><ArrowLeft className="h-3.5 w-3.5" /> Back to companies</Link>
        </Button>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-semibold text-primary">
              {initials(org.name)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold tracking-tight">{org.name}</h2>
                <Badge variant="outline" className={cn('text-[11px]',
                  org.is_active ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700')}>
                  {org.is_active ? 'Active' : 'Disabled'}
                </Badge>
                {org.security_review_at && (
                  <Badge variant="outline" className="border-amber-200 bg-amber-50 text-[11px] text-amber-700">
                    <AlertTriangle className="mr-1 h-3 w-3" /> Under security review
                  </Badge>
                )}
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Joined {formatDate(org.created_at)} · organisation #{org.id}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setExtending(true)}>
              <CalendarPlus className="h-4 w-4" /> Extend
            </Button>
            <Button variant={org.is_active ? 'destructive' : 'default'} size="sm" className="gap-1.5" onClick={toggleOrg}>
              {org.is_active ? <><ShieldOff className="h-4 w-4" /> Disable</> : <><ShieldCheck className="h-4 w-4" /> Enable</>}
            </Button>
          </div>
        </div>
      </div>

      {/* ---------- Tabs (spec §06) ---------- */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview" className="text-xs">Overview</TabsTrigger>
          <TabsTrigger value="people" className="text-xs">People &amp; Access</TabsTrigger>
          <TabsTrigger value="sites" className="text-xs">Sites</TabsTrigger>
          <TabsTrigger value="subscription" className="text-xs">Subscription</TabsTrigger>
          <TabsTrigger value="usage" className="text-xs">Usage</TabsTrigger>
          <TabsTrigger value="support" className="text-xs">Support</TabsTrigger>
          <TabsTrigger value="security" className="text-xs">Security</TabsTrigger>
          <TabsTrigger value="audit" className="text-xs">Audit</TabsTrigger>
          <TabsTrigger value="data" className="text-xs">Data</TabsTrigger>
        </TabsList>

        {/* ---------- Overview ---------- */}
        <TabPane value="overview">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-border/60">
              <CardHeader className="pb-3"><CardTitle className="text-base">Account</CardTitle></CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <Field label="Super admin" value={superAdmin?.name} icon={Users} muted />
                <Field label="Email" value={superAdmin?.email} icon={Mail} muted />
                <Field label="Phone" value={superAdmin?.phone} icon={Phone} muted />
                <Field label="Last login" value={lastLogin ? formatDateTime(lastLogin) : null} icon={Clock} muted />
              </CardContent>
            </Card>

            <Card className="border-border/60">
              <CardHeader className="pb-3"><CardTitle className="text-base">Plan &amp; health</CardTitle></CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <Field label="Plan" value={sub ? sub.plan_name : 'No active plan'} icon={CreditCard} />
                <Field label="Price" value={sub ? `${formatINR(sub.price_inr)}/${sub.billing_cycle === 'annual' ? 'yr' : 'mo'}` : null} muted />
                <Field label="Renews" value={sub ? `${formatDate(sub.current_period_end)} (${daysLeft(sub.current_period_end)}d)` : null} muted />
                <Field label="Active sessions" value={String(activeSessions)} icon={Monitor} />
              </CardContent>
            </Card>

            <Card className="border-border/60 lg:col-span-2">
              <CardHeader className="pb-3"><CardTitle className="text-base">At a glance</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Field label="Users" value={String(data.users.length)} />
                <Field label="Sites" value={String(data.sites.length)} />
                <Field label="Plots" value={String(data.sites.reduce((a, s) => a + (s.plot_count || 0), 0))} />
                <Field label="Subscriptions" value={String(data.subscription_history.length)} />
              </CardContent>
            </Card>
          </div>
        </TabPane>

        {/* ---------- People & Access ---------- */}
        <TabPane value="people">
          <Card className="overflow-hidden border-border/60">
            <CardContent className="p-0">
              {data.users.length === 0 ? <Empty icon={Users} title="No users" /> : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="py-3 pl-4">User</TableHead>
                        <TableHead className="py-3">Role</TableHead>
                        <TableHead className="py-3">Last login</TableHead>
                        <TableHead className="py-3 text-center">Sessions</TableHead>
                        <TableHead className="py-3">MFA</TableHead>
                        <TableHead className="py-3 pr-4">State</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.users.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell className="py-3 pl-4">
                            <p className="text-sm font-medium">{u.name}</p>
                            <p className="text-xs text-muted-foreground">{u.email}</p>
                          </TableCell>
                          <TableCell className="py-3">
                            <Badge variant="secondary" className="text-[11px]">{ROLE_LABEL[u.role] || u.role}</Badge>
                          </TableCell>
                          <TableCell className="py-3 text-xs text-muted-foreground">
                            {u.last_login_at ? formatDateTime(u.last_login_at) : 'Never'}
                          </TableCell>
                          <TableCell className="py-3 text-center text-sm tabular-nums">{u.active_sessions}</TableCell>
                          <TableCell className="py-3">
                            {u.mfa_enabled
                              ? <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[10px] text-emerald-700">On</Badge>
                              : <span className="text-xs text-muted-foreground/60">Off</span>}
                          </TableCell>
                          <TableCell className="py-3 pr-4">
                            {!u.is_active
                              ? <Badge variant="outline" className="border-red-200 bg-red-50 text-[10px] text-red-700">Disabled</Badge>
                              : u.locked_until && new Date(u.locked_until) > new Date()
                                ? <Badge variant="outline" className="border-amber-200 bg-amber-50 text-[10px] text-amber-700">Locked</Badge>
                                : <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[10px] text-emerald-700">Active</Badge>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabPane>

        {/* ---------- Sites ---------- */}
        <TabPane value="sites">
          <Card className="overflow-hidden border-border/60">
            <CardContent className="p-0">
              {data.sites.length === 0 ? <Empty icon={MapPin} title="No sites" body="This organisation has not created any sites yet." /> : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="py-3 pl-4">Site</TableHead>
                        <TableHead className="py-3">Location</TableHead>
                        <TableHead className="py-3 text-right">Plots</TableHead>
                        <TableHead className="py-3 text-right">Sold</TableHead>
                        <TableHead className="py-3 text-center">Assigned users</TableHead>
                        <TableHead className="py-3 pr-4">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.sites.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="py-3 pl-4">
                            <p className="text-sm font-medium">{s.name}</p>
                            <p className="text-xs text-muted-foreground">{s.code} · created {formatDate(s.created_at)}</p>
                          </TableCell>
                          <TableCell className="py-3 text-sm">
                            {[s.city, s.state].filter(Boolean).join(', ') || <span className="text-muted-foreground/60">—</span>}
                          </TableCell>
                          <TableCell className="py-3 text-right text-sm tabular-nums">{s.plot_count}</TableCell>
                          <TableCell className="py-3 text-right text-sm tabular-nums">{s.sold_count}</TableCell>
                          <TableCell className="py-3 text-center text-sm tabular-nums">{s.assigned_users}</TableCell>
                          <TableCell className="py-3 pr-4">
                            <Badge variant="secondary" className="text-[11px]">{s.status || 'active'}</Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabPane>

        {/* ---------- Subscription ---------- */}
        <TabPane value="subscription">
          <div className="space-y-4">
            <Card className="border-border/60">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Current subscription</CardTitle>
                <CardDescription>
                  Managed from <Link to="/billing" className="text-primary hover:underline">Subscriptions &amp; Billing</Link>.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-4">
                <Field label="Plan" value={sub?.plan_name || 'None'} />
                <Field label="Interval" value={sub?.billing_cycle} muted />
                <Field label="Price" value={sub ? formatINR(sub.price_inr) : null} muted />
                <Field label="Period end" value={sub ? formatDate(sub.current_period_end) : null} muted />
              </CardContent>
            </Card>

            <Card className="overflow-hidden border-border/60">
              <CardHeader className="pb-3"><CardTitle className="text-base">History</CardTitle></CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="py-3 pl-4">Plan</TableHead>
                        <TableHead className="py-3">Status</TableHead>
                        <TableHead className="py-3">Period</TableHead>
                        <TableHead className="py-3 pr-4">Created</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.subscription_history.map((h) => (
                        <TableRow key={h.id}>
                          <TableCell className="py-3 pl-4 text-sm">{h.plan_name}</TableCell>
                          <TableCell className="py-3"><Badge variant="outline" className="text-[10px] capitalize">{h.status}</Badge></TableCell>
                          <TableCell className="py-3 text-xs text-muted-foreground">
                            {h.current_period_start ? `${formatDate(h.current_period_start)} → ${formatDate(h.current_period_end)}` : 'never activated'}
                          </TableCell>
                          <TableCell className="py-3 pr-4 text-xs text-muted-foreground">{formatDate(h.created_at)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabPane>

        {/* ---------- Usage ---------- */}
        <TabPane value="usage">
          {extra.usage?.features ? (
            <div className="space-y-4">
              <Card className="border-border/60">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Consumption</CardTitle>
                  <CardDescription>
                    Counted live · last calculated {extra.usage.last_calculated_at ? formatDateTime(extra.usage.last_calculated_at) : 'never'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <Field label="Sites" value={`${extra.usage.usage.sites}${extra.usage.plan?.site_limit != null ? ` / ${extra.usage.plan.site_limit}` : ''}`} />
                  <Field label="Users" value={`${extra.usage.usage.users}${extra.usage.plan?.max_users != null ? ` / ${extra.usage.plan.max_users}` : ''}`} />
                  <Field label="Portal users" value={String(extra.usage.usage.portal_users)} />
                  <Field label="Plots" value={String(extra.usage.usage.plots)} />
                </CardContent>
              </Card>

              <Card className="border-border/60">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Feature entitlements</CardTitle>
                  <CardDescription>
                    Managed from <Link to="/usage" className="text-primary hover:underline">Usage &amp; Entitlements</Link>.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-1.5">
                  {extra.usage.features.map((f) => (
                    <div key={f.feature_key} className="flex items-center justify-between rounded-lg border p-2.5">
                      <div className="flex items-center gap-2">
                        {f.enabled ? <ShieldCheck className="h-4 w-4 text-emerald-600" /> : <ShieldOff className="h-4 w-4 text-muted-foreground/50" />}
                        <span className="text-sm">{f.display_name}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-muted-foreground">{f.limit_value == null ? 'unlimited' : `limit ${f.limit_value}`}</span>
                        <Badge variant="outline" className="text-[10px]">{f.source}</Badge>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          ) : <Empty icon={Gauge} title="Usage unavailable" />}
        </TabPane>

        {/* ---------- Support ---------- */}
        <TabPane value="support">
          <Card className="overflow-hidden border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Tickets</CardTitle>
              <CardDescription>
                Open from <Link to="/support" className="text-primary hover:underline">Support &amp; Tickets</Link>.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {!extra.support?.tickets?.length ? <Empty icon={LifeBuoy} title="No tickets" body="This organisation has raised no support tickets." /> : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="py-3 pl-4">Ticket</TableHead>
                        <TableHead className="py-3">Priority</TableHead>
                        <TableHead className="py-3">Status</TableHead>
                        <TableHead className="py-3 pr-4">Opened</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {extra.support.tickets.map((t) => (
                        <TableRow key={t.id}>
                          <TableCell className="py-3 pl-4">
                            <p className="text-sm font-medium">{t.subject}</p>
                            <p className="text-xs text-muted-foreground">{t.ticket_number}</p>
                          </TableCell>
                          <TableCell className="py-3"><Badge variant="outline" className="text-[10px] capitalize">{t.priority}</Badge></TableCell>
                          <TableCell className="py-3"><Badge variant="secondary" className="text-[10px]">{t.status.replace(/_/g, ' ')}</Badge></TableCell>
                          <TableCell className="py-3 pr-4 text-xs text-muted-foreground">{formatDateTime(t.created_at)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabPane>

        {/* ---------- Security ---------- */}
        <TabPane value="security">
          <Card className="overflow-hidden border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Sessions</CardTitle>
              <CardDescription>
                Revoke from <Link to="/security" className="text-primary hover:underline">Security &amp; Sessions</Link>.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {!extra.security?.sessions?.length ? <Empty icon={KeyRound} title="No sessions recorded" /> : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="py-3 pl-4">User</TableHead>
                        <TableHead className="py-3">IP</TableHead>
                        <TableHead className="py-3">Last seen</TableHead>
                        <TableHead className="py-3 pr-4">State</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {extra.security.sessions.slice(0, 25).map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="py-3 pl-4 text-sm">{s.user_email}</TableCell>
                          <TableCell className="py-3 font-mono text-xs">{s.ip_address}</TableCell>
                          <TableCell className="py-3 text-xs text-muted-foreground">
                            {formatDateTime(s.last_seen_at || s.login_time)}
                          </TableCell>
                          <TableCell className="py-3 pr-4">
                            {s.is_active
                              ? <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[10px] text-emerald-700">Active</Badge>
                              : <Badge variant="outline" className="text-[10px] text-muted-foreground">Ended</Badge>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabPane>

        {/* ---------- Audit ---------- */}
        <TabPane value="audit">
          <Card className="border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Audit events</CardTitle>
              <CardDescription>Owner actions scoped to this organisation.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {!extra.audit?.events?.length ? <Empty icon={ScrollText} title="No audit events" /> :
                extra.audit.events.map((e) => (
                  <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-medium">{e.action}</p>
                      <p className="truncate text-muted-foreground">{e.summary}</p>
                    </div>
                    <span className="shrink-0 text-muted-foreground">{e.actor_name} · {formatDateTime(e.created_at)}</span>
                  </div>
                ))}
            </CardContent>
          </Card>
        </TabPane>

        {/* ---------- Data ---------- */}
        <TabPane value="data">
          <Card className="border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Exports &amp; deletion</CardTitle>
              <CardDescription>
                Run from <Link to="/data" className="text-primary hover:underline">Data &amp; Backups</Link>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {(() => {
                const exps = (extra.data?.exports || []).filter((e) => e.organization_id === Number(id));
                const dels = (extra.data?.deletion_requests || []).filter((d) => d.organization_id === Number(id));
                if (!exps.length && !dels.length) {
                  return <Empty icon={Database} title="No data jobs" body="No exports or deletion requests for this organisation." />;
                }
                return (
                  <>
                    {exps.map((e) => (
                      <div key={`e${e.id}`} className="flex items-center justify-between rounded-lg border p-2.5 text-xs">
                        <span className="flex items-center gap-1.5">
                          <Download className="h-3.5 w-3.5 text-muted-foreground" />
                          Export #{e.id} · {Object.values(e.row_counts || {}).reduce((a, b) => a + b, 0)} rows
                        </span>
                        <span className="text-muted-foreground">{formatDateTime(e.requested_at)}</span>
                      </div>
                    ))}
                    {dels.map((d) => (
                      <div key={`d${d.id}`} className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/50 p-2.5 text-xs">
                        <span>Deletion request · {d.status}</span>
                        <span className="text-muted-foreground">eligible {formatDate(d.eligible_at)}</span>
                      </div>
                    ))}
                  </>
                );
              })()}
            </CardContent>
          </Card>
        </TabPane>
      </Tabs>

      {extending && (
        <ExtendDialog
          org={{ id: org.id, name: org.name }}
          onClose={() => setExtending(false)}
          onDone={() => { setExtending(false); setExtra({}); load(); }}
        />
      )}
    </div>
  );
};

export default CompanyDetail;
