import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Building2, User, Mail, Phone, KeyRound, Eye, EyeOff, RefreshCw, Copy, Check,
  ArrowRight, ArrowLeft, CalendarClock, Loader2, Receipt, MapPin,
} from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import PlanPicker from '@/components/PlanPicker';
import { formatINR, formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

const randomPassword = () => Math.random().toString(36).slice(-6) + Math.random().toString(36).slice(-4).toUpperCase();

const emptyForm = { company_name: '', name: '', email: '', phone: '', password: '', days: '30' };

const DAY_PRESETS = [30, 90, 180, 365];

/** Numbered card header — makes the two-step shape of the form obvious at a glance. */
const StepHeader = ({ step, title, description }) => (
  <CardHeader className="pb-4">
    <CardTitle className="flex items-center gap-2.5 text-base">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
        {step}
      </span>
      {title}
    </CardTitle>
    <CardDescription className="pl-[34px]">{description}</CardDescription>
  </CardHeader>
);

/** Label + value row for the summary rail; falls back to a muted placeholder while empty. */
const SummaryRow = ({ label, value, placeholder = 'Not set', strong }) => (
  <div className="flex items-baseline justify-between gap-3">
    <span className="shrink-0 text-xs text-muted-foreground">{label}</span>
    <span className={cn(
      'truncate text-right text-sm',
      value ? (strong ? 'font-semibold' : 'font-medium') : 'text-muted-foreground/60'
    )}>
      {value || placeholder}
    </span>
  </div>
);

const RegisterCompany = () => {
  const navigate = useNavigate();
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [planId, setPlanId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [showPass, setShowPass] = useState(true);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/billing/plans')
      .then((d) => {
        setPlans(d.plans);
        setPlanId(d.plans[0]?.id ?? null);
      })
      .catch(() => {})
      .finally(() => setPlansLoading(false));
  }, []);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === planId) || null,
    [plans, planId]
  );

  const days = parseInt(form.days, 10) || 0;

  /** Preview of the period end the backend will set, so it can be read out to the customer. */
  const validTill = useMemo(
    () => (days > 0 ? formatDate(new Date(Date.now() + days * 86400000)) : null),
    [days]
  );

  const copyPassword = async () => {
    if (!form.password) return;
    try {
      await navigator.clipboard.writeText(form.password);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Could not copy — select the field and copy manually.');
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!planId) { toast.error('Choose a plan'); return; }
    setLoading(true);
    try {
      const data = await api.post('/owner/organizations', {
        company_name: form.company_name,
        name: form.name,
        email: form.email,
        phone: form.phone || undefined,
        password: form.password,
        plan_id: planId,
        days: parseInt(form.days, 10) || 30,
      });
      toast.success(data.message);
      navigate(`/companies/${data.organization.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* ---------- Page header ---------- */}
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2 h-8 gap-1 text-muted-foreground">
          <Link to="/companies"><ArrowLeft className="h-3.5 w-3.5" /> Back to companies</Link>
        </Button>
        <h2 className="text-xl font-semibold tracking-tight">Register a company</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Onboard a customer manually — for phone or offline deals. Skips Razorpay entirely; the
          subscription activates immediately.
        </p>
      </div>

      <form onSubmit={submit} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ---------- Left: the form ---------- */}
        <div className="space-y-6">
          <Card className="border-border/60">
            <StepHeader
              step="1"
              title="Company & super admin"
              description="The super admin can create their own admins and sub-admins after login."
            />
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="company_name">Company name</Label>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="company_name" value={form.company_name} onChange={set('company_name')}
                    placeholder="Shree Ganesh Developers" required disabled={loading}
                    className="h-10 pl-9"
                  />
                </div>
              </div>

              <Separator />

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name">Super admin name</Label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="name" value={form.name} onChange={set('name')}
                      placeholder="Full name" required disabled={loading}
                      className="h-10 pl-9"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="email" type="email" value={form.email} onChange={set('email')}
                      placeholder="admin@company.com" required disabled={loading}
                      className="h-10 pl-9"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">This becomes their login ID.</p>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone <span className="font-normal text-muted-foreground">(optional)</span></Label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="phone" type="tel" value={form.phone} onChange={set('phone')}
                      placeholder="98XXXXXXXX" disabled={loading}
                      className="h-10 pl-9"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="password" type={showPass ? 'text' : 'password'}
                        value={form.password} onChange={set('password')}
                        placeholder="Min. 6 characters" required minLength={6} disabled={loading}
                        className="h-10 pl-9 pr-16 font-mono"
                      />
                      <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center">
                        <button
                          type="button" tabIndex={-1} onClick={copyPassword}
                          aria-label="Copy password"
                          className="rounded p-1 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
                          disabled={!form.password}
                        >
                          {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                        </button>
                        <button
                          type="button" tabIndex={-1} onClick={() => setShowPass((s) => !s)}
                          aria-label={showPass ? 'Hide password' : 'Show password'}
                          className="rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
                        >
                          {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    <Button
                      type="button" variant="outline" size="icon" className="h-10 w-10 shrink-0"
                      title="Generate password" disabled={loading}
                      onClick={() => setForm((f) => ({ ...f, password: randomPassword() }))}
                    >
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Share this with the customer — it is shown here only once.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <StepHeader
              step="2"
              title="Plan & validity"
              description="The subscription activates immediately for the chosen number of days."
            />
            <CardContent className="space-y-6">
              {plansLoading ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[104px] rounded-xl" />)}
                </div>
              ) : plans.length === 0 ? (
                <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                  No plans available — check the billing configuration.
                </p>
              ) : (
                <PlanPicker plans={plans} value={planId} onChange={setPlanId} />
              )}

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="days">Validity</Label>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-32">
                    <Input
                      id="days" type="number" min="1" value={form.days} onChange={set('days')}
                      disabled={loading} className="h-10 pr-12"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                      days
                    </span>
                  </div>
                  {DAY_PRESETS.map((d) => (
                    <Button
                      key={d} type="button" variant={days === d ? 'default' : 'outline'} size="sm"
                      className="h-9" disabled={loading}
                      onClick={() => setForm((f) => ({ ...f, days: String(d) }))}
                    >
                      {d === 365 ? '1 year' : `${d}d`}
                    </Button>
                  ))}
                </div>
                {validTill && (
                  <p className="flex items-center gap-1.5 pt-1 text-xs text-muted-foreground">
                    <CalendarClock className="h-3.5 w-3.5" /> Valid till <span className="font-medium text-foreground">{validTill}</span>
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ---------- Right: live summary ---------- */}
        <aside className="lg:sticky lg:top-6">
          <Card className="border-border/60">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <Receipt className="h-4 w-4 text-primary" /> Summary
              </CardTitle>
              <CardDescription>Confirm before activating.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2.5">
                <SummaryRow label="Company" value={form.company_name} />
                <SummaryRow label="Super admin" value={form.name} />
                <SummaryRow label="Email" value={form.email} />
              </div>

              <Separator />

              {selectedPlan ? (
                <div className="space-y-2.5">
                  <SummaryRow label="Plan" value={selectedPlan.name} />
                  <SummaryRow label="Monthly price" value={`${formatINR(selectedPlan.price_inr)}/mo`} />
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-xs text-muted-foreground">Site limit</span>
                    <span className="flex items-center gap-1 text-sm font-medium">
                      <MapPin className="h-3 w-3 text-muted-foreground" />
                      {selectedPlan.site_limit} site{selectedPlan.site_limit === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground/60">No plan selected</p>
              )}

              <Separator />

              <div className="space-y-2.5">
                <SummaryRow label="Validity" value={days > 0 ? `${days} day${days === 1 ? '' : 's'}` : ''} />
                <SummaryRow label="Valid till" value={validTill} strong />
              </div>

              <Button type="submit" disabled={loading} className="h-11 w-full gap-2">
                {loading ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> Registering…</>
                ) : (
                  <>Register & activate <ArrowRight className="h-4 w-4" /></>
                )}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                No payment is collected — the plan is marked active on creation.
              </p>
            </CardContent>
          </Card>
        </aside>
      </form>
    </div>
  );
};

export default RegisterCompany;
