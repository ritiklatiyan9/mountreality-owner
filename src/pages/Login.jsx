import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Building2, Mail, Lock, Eye, EyeOff, ArrowRight, AlertCircle,
  Loader2, ShieldCheck, Layers, ScrollText, KeyRound, ArrowLeft,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';

/** Swap for a local import (e.g. `import hero from '@/assets/hero.jpg'`) to drop the remote dependency. */
const HERO_IMAGE =
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1400&q=80';

const HIGHLIGHTS = [
  { icon: Layers, title: 'Every tenant, one panel', body: 'Companies, sites and plots across the platform.' },
  { icon: ShieldCheck, title: 'Role-scoped access', body: 'Owner-only surface, separate from tenant logins.' },
  { icon: ScrollText, title: 'Full audit trail', body: 'Approvals and ledger movements stay traceable.' },
];

const Login = () => {
  const { login, verifyMfa, resendMfa } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState(() => localStorage.getItem('ownerEmail') || '');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(() => Boolean(localStorage.getItem('ownerEmail')));
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Second factor state. `challenge` being set switches the form to the code step.
  const [challenge, setChallenge] = useState(null);
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const rememberEmail = () => {
    if (remember) localStorage.setItem('ownerEmail', email);
    else localStorage.removeItem('ownerEmail');
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await login(email, password);
      if (result.mfaRequired) {
        setChallenge(result);
        setCooldown(60);
        setLoading(false);
        return;
      }
      rememberEmail();
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const submitOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await verifyMfa(challenge.pendingToken, otp);
      rememberEmail();
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      setOtp('');
      setLoading(false);
    }
  };

  const resend = async () => {
    setError('');
    try {
      const d = await resendMfa(challenge.pendingToken);
      toast.success(d.message);
      setCooldown(60);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-background p-4 lg:p-6">
      <div className="mx-auto grid min-h-[calc(100vh-2rem)] w-full max-w-7xl lg:min-h-[calc(100vh-3rem)] lg:grid-cols-2">

        {/* ---------- Form ---------- */}
        <div className="flex flex-col justify-between rounded-3xl bg-card px-6 py-8 shadow-sm ring-1 ring-border sm:px-10 lg:rounded-r-none">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Building2 className="h-5 w-5" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-foreground">MountReality</span>
          </div>

          <div className="mx-auto w-full max-w-sm py-10">
            <p className="text-sm font-medium text-primary">Owner Panel</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-[34px]">
              {challenge ? 'Check your email' : 'Welcome back'}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {challenge
                ? <>We sent a 6-digit code to <span className="font-medium text-foreground">{challenge.sentTo}</span>. It expires in {challenge.expiresInMinutes} minutes.</>
                : 'Sign in to manage companies, sites and platform settings.'}
            </p>

            {error && (
              <Alert variant="destructive" className="mt-6">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {/* ---------- Second factor ---------- */}
            {challenge ? (
              <form onSubmit={submitOtp} className="mt-7 space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="otp">Sign-in code</Label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="otp"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="123456"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      required
                      autoFocus
                      disabled={loading}
                      className="h-12 rounded-xl bg-secondary/60 pl-10 text-center font-mono text-lg tracking-[0.5em] focus-visible:bg-card"
                    />
                  </div>
                </div>

                <Button type="submit" disabled={loading || otp.length !== 6}
                  className="h-12 w-full rounded-xl text-[15px] shadow-lg shadow-primary/20">
                  {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Verifying…</>
                           : <>Verify and sign in <ArrowRight className="h-4 w-4" /></>}
                </Button>

                <div className="flex items-center justify-between text-sm">
                  <button type="button" onClick={() => { setChallenge(null); setOtp(''); setError(''); }}
                    className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
                    <ArrowLeft className="h-3.5 w-3.5" /> Start again
                  </button>
                  <button type="button" onClick={resend} disabled={cooldown > 0}
                    className="text-primary disabled:text-muted-foreground">
                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                  </button>
                </div>
              </form>
            ) : (
            <form onSubmit={submit} className="mt-7 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email">Email address</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="owner@mountreality.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoFocus
                    disabled={loading}
                    className="h-12 rounded-xl bg-secondary/60 pl-10 focus-visible:bg-card"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={loading}
                    className="h-12 rounded-xl bg-secondary/60 pl-10 pr-11 focus-visible:bg-card"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((s) => !s)}
                    tabIndex={-1}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="h-4 w-4 cursor-pointer rounded border-input accent-primary"
                  />
                  Remember me
                </label>
                <span className="text-sm text-muted-foreground">
                  Lost access? Contact support.
                </span>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="h-12 w-full rounded-xl text-[15px] shadow-lg shadow-primary/20"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Signing in…
                  </>
                ) : (
                  <>
                    Sign in <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
            )}
          </div>

          <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            Owner credentials only — tenant logins are rejected here.
          </p>
        </div>

        {/* ---------- Showcase ---------- */}
        <div
          className="relative hidden overflow-hidden rounded-3xl bg-slate-900 bg-cover bg-center lg:block lg:rounded-l-none"
          style={{ backgroundImage: `url(${HERO_IMAGE})` }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-slate-900/30" />
          <div className="absolute inset-0 bg-gradient-to-br from-primary/25 to-transparent" />

          <div className="relative flex h-full flex-col justify-end gap-8 p-10 xl:p-12">
            <div className="max-w-md">
              <h2 className="text-[32px] font-semibold leading-tight tracking-tight text-white xl:text-4xl">
                Every property, every ledger — under one roof.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-slate-300">
                The owner console for MountReality: provision companies, oversee sites and keep the
                books straight across the whole platform.
              </p>
            </div>

            <div className="grid gap-3">
              {HIGHLIGHTS.map(({ icon: Icon, title, body }) => (
                <div
                  key={title}
                  className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.07] p-4 backdrop-blur-md"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">{title}</p>
                    <p className="mt-0.5 text-[13px] leading-snug text-slate-300">{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
