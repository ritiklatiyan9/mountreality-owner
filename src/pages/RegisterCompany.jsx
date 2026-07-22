import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Building2, Eye, EyeOff, ShieldCheck, ArrowRight, RefreshCw } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import PlanPicker from '@/components/PlanPicker';

const randomPassword = () => Math.random().toString(36).slice(-6) + Math.random().toString(36).slice(-4).toUpperCase();

const emptyForm = { company_name: '', name: '', email: '', phone: '', password: '', days: '30' };

const RegisterCompany = () => {
  const navigate = useNavigate();
  const [plans, setPlans] = useState([]);
  const [planId, setPlanId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [showPass, setShowPass] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/billing/plans').then((d) => {
      setPlans(d.plans);
      setPlanId(d.plans[0]?.id ?? null);
    }).catch(() => {});
  }, []);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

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
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Register a company</h2>
        <p className="text-sm text-muted-foreground">
          Onboard a customer manually — for phone/offline deals. Skips Razorpay entirely; the subscription activates immediately.
        </p>
      </div>

      <form onSubmit={submit} className="space-y-6">
        <Card className="border-border/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2"><Building2 className="h-4 w-4 text-primary" /> Company & Super Admin</CardTitle>
            <CardDescription>The super admin can create their own admins/sub-admins after login</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="company_name">Company name</Label>
              <Input id="company_name" value={form.company_name} onChange={set('company_name')} placeholder="Shree Ganesh Developers" required disabled={loading} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Super admin name</Label>
                <Input id="name" value={form.name} onChange={set('name')} placeholder="Full name" required disabled={loading} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={form.email} onChange={set('email')} placeholder="admin@company.com" required disabled={loading} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone (optional)</Label>
                <Input id="phone" type="tel" value={form.phone} onChange={set('phone')} placeholder="98XXXXXXXX" disabled={loading} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      id="password" type={showPass ? 'text' : 'password'} value={form.password} onChange={set('password')}
                      placeholder="Min. 6 characters" required disabled={loading} className="pr-10"
                    />
                    <button type="button" tabIndex={-1} onClick={() => setShowPass((s) => !s)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <Button type="button" variant="outline" size="icon" title="Generate password" onClick={() => setForm((f) => ({ ...f, password: randomPassword() }))} disabled={loading}>
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">Share this password with the customer — it's shown here only once.</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /> Plan & validity</CardTitle>
            <CardDescription>Subscription activates immediately for the chosen number of days</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <PlanPicker plans={plans} value={planId} onChange={setPlanId} />
            <div className="max-w-xs space-y-2">
              <Label htmlFor="days">Validity (days)</Label>
              <Input id="days" type="number" min="1" value={form.days} onChange={set('days')} disabled={loading} />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={loading} size="lg" className="gap-2">
            {loading ? 'Registering…' : <>Register & activate <ArrowRight className="h-4 w-4" /></>}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default RegisterCompany;
