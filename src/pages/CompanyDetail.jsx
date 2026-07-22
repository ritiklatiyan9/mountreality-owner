import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeft, Building2, CalendarClock, MapPin, Users, ShieldCheck, ShieldOff,
  CalendarPlus, Mail, Phone, BadgeCheck, Clock, Crown,
} from 'lucide-react';
import { api } from '@/api/client';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import ExtendDialog from '@/components/ExtendDialog';
import { formatINR, formatDate, formatDateTime, daysLeft, initials } from '@/lib/format';

const ROLE_LABEL = { super_admin: 'Super Admin', admin: 'Admin', sub_admin: 'Sub Admin' };

const CompanyDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [extending, setExtending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const detail = await api.get(`/owner/organizations/${id}`);
      setData(detail);
    } catch (err) {
      toast.error(err.message);
      navigate('/companies');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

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

  const { organization: org, current_subscription: sub, subscription_history, users, sites } = data;
  const remaining = sub ? daysLeft(sub.current_period_end) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" className="mt-0.5 shrink-0" onClick={() => navigate('/companies')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold">{org.name}</h2>
              {org.is_active
                ? <Badge variant="outline" className="border-emerald-300 text-emerald-600">Active</Badge>
                : <Badge variant="outline" className="border-red-300 text-red-600">Disabled</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">Joined {formatDate(org.created_at)} · Organization #{org.id}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setExtending(true)} className="gap-1.5">
            <CalendarPlus className="h-4 w-4" /> Extend
          </Button>
          <Button variant={org.is_active ? 'destructive' : 'default'} size="sm" onClick={toggleOrg} className="gap-1.5">
            {org.is_active ? <><ShieldOff className="h-4 w-4" /> Disable</> : <><ShieldCheck className="h-4 w-4" /> Enable</>}
          </Button>
        </div>
      </div>

      {/* Subscription + usage summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-border/60">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <BadgeCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{sub ? sub.plan_name : 'No active plan'}</p>
              <p className="text-xs text-muted-foreground">{sub ? `${formatINR(sub.price_inr)}/mo` : 'Awaiting payment'}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-warning/10 text-warning">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{sub ? formatDate(sub.current_period_end) : '—'}</p>
              <p className="text-xs text-muted-foreground">{sub ? `${remaining} day${remaining === 1 ? '' : 's'} left` : 'Valid till'}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-success/10 text-success">
              <MapPin className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{sites.length}{sub ? ` / ${sub.site_limit}` : ''} sites</p>
              <p className="text-xs text-muted-foreground">{users.length} user{users.length === 1 ? '' : 's'} total</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="users" className="w-full">
        <TabsList>
          <TabsTrigger value="users" className="gap-1.5"><Users className="h-3.5 w-3.5" /> Users</TabsTrigger>
          <TabsTrigger value="sites" className="gap-1.5"><MapPin className="h-3.5 w-3.5" /> Sites</TabsTrigger>
          <TabsTrigger value="billing" className="gap-1.5"><Clock className="h-3.5 w-3.5" /> Subscription history</TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <Card className="border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Users</CardTitle>
              <CardDescription>Everyone with a login in this organization</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {users.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No users yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Contact</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Joined</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {users.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                                {initials(u.name)}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-medium">{u.name}</span>
                                {u.role === 'super_admin' && <Crown className="h-3.5 w-3.5 text-amber-500" />}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Mail className="h-3 w-3" /> {u.email}</p>
                            {u.phone && <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Phone className="h-3 w-3" /> {u.phone}</p>}
                          </TableCell>
                          <TableCell><Badge variant="outline">{ROLE_LABEL[u.role] || u.role}</Badge></TableCell>
                          <TableCell>
                            {u.is_active
                              ? <Badge variant="outline" className="border-emerald-300 text-emerald-600">Active</Badge>
                              : <Badge variant="outline" className="border-red-300 text-red-600">Blocked</Badge>}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{formatDate(u.created_at)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sites">
          <Card className="border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Sites</CardTitle>
              <CardDescription>Real estate projects managed under this organization</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {sites.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No sites created yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Site</TableHead>
                        <TableHead>Code</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Created</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sites.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="font-medium">{s.name}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{s.code || '—'}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{[s.city, s.state].filter(Boolean).join(', ') || '—'}</TableCell>
                          <TableCell><Badge variant="outline" className="capitalize">{s.status}</Badge></TableCell>
                          <TableCell className="text-sm text-muted-foreground">{formatDate(s.created_at)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="billing">
          <Card className="border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Subscription history</CardTitle>
              <CardDescription>Every plan period, including manual extensions</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {subscription_history.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No subscriptions yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Plan</TableHead>
                        <TableHead>Period</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Source</TableHead>
                        <TableHead>Created</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {subscription_history.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="font-medium">{s.plan_name}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {s.current_period_start ? `${formatDate(s.current_period_start)} → ${formatDate(s.current_period_end)}` : '—'}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                s.status === 'active' ? 'border-emerald-300 text-emerald-600' :
                                s.status === 'pending' ? 'border-amber-300 text-amber-600' :
                                'border-border text-muted-foreground'
                              }
                            >
                              {s.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm">{s.amount_inr ? formatINR(s.amount_inr) : '—'}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{s.razorpay_payment_id ? 'Razorpay' : 'Manual (owner)'}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{formatDateTime(s.created_at)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {extending && (
        <ExtendDialog
          org={{ id: org.id, name: org.name, plan_id: sub?.plan_id }}
          onClose={() => setExtending(false)}
          onDone={() => { setExtending(false); load(); }}
        />
      )}
    </div>
  );
};

export default CompanyDetail;
