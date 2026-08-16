import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ShieldCheck, TriangleAlert } from 'lucide-react';
import { api, setReauthToken } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';

const ReauthContext = createContext(null);

/**
 * Step-up re-authentication (spec §15).
 *
 * Wrap a destructive call in `elevated(fn)`. If the server refuses with
 * REAUTH_REQUIRED, this prompts for the account's own proof — an emailed code when MFA
 * is on, the password otherwise — then runs `fn` again with the grant attached.
 *
 * Retrying the original call matters: the alternative is telling the operator to
 * re-enter what they were doing, which turns a security control into an obstacle and
 * makes people look for ways around it.
 */
export const ReauthProvider = ({ children }) => {
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState(null);
  const [mfaToken, setMfaToken] = useState(null);
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const resolver = useRef(null);

  const close = (result) => {
    setOpen(false);
    setSecret('');
    setError(null);
    if (resolver.current) { resolver.current(result); resolver.current = null; }
  };

  /** Ask the user to prove who they are. Resolves true once a grant is held. */
  const challenge = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const started = await api.post('/owner/security/reauth/start', {});
      setMethod(started.method);
      setMfaToken(started.mfa_pending_token || null);
      setSecret('');
      setOpen(true);
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
      return false;
    }
    setBusy(false);
    return new Promise((resolve) => { resolver.current = resolve; });
  }, []);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const d = await api.post('/owner/security/reauth',
        method === 'mfa'
          ? { otp: secret.trim(), mfa_pending_token: mfaToken }
          : { password: secret });
      setReauthToken(d.reauth_token);
      toast.success(d.message);
      close(true);
    } catch (err) {
      // Kept in the dialog rather than a toast: the user has to act on it right here.
      setError(err.message);
    } finally { setBusy(false); }
  };

  /**
   * Run `fn`; if it needs elevation, obtain it and run `fn` once more.
   * Only ONE retry — a second refusal is a real failure, not a prompt loop.
   */
  const elevated = useCallback(async (fn) => {
    try {
      return await fn();
    } catch (err) {
      if (err?.code !== 'REAUTH_REQUIRED') throw err;
      const granted = await challenge();
      if (!granted) throw Object.assign(new Error('Cancelled — nothing was changed'), { cancelled: true });
      return fn();
    }
  }, [challenge]);

  return (
    <ReauthContext.Provider value={{ elevated }}>
      {children}

      <Dialog open={open} onOpenChange={(o) => { if (!o) close(false); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" /> Confirm it's you
            </DialogTitle>
            <DialogDescription>
              {method === 'mfa'
                ? 'This action changes access or credentials, so it needs a fresh check. Enter the code we just emailed you.'
                : 'This action changes access or credentials, so it needs a fresh check. Enter your password.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>{method === 'mfa' ? 'Emailed code' : 'Password'}</Label>
              <Input
                type={method === 'mfa' ? 'text' : 'password'}
                inputMode={method === 'mfa' ? 'numeric' : undefined}
                autoFocus
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && secret.trim()) confirm(); }}
                placeholder={method === 'mfa' ? '6-digit code' : 'Your password'}
                className={method === 'mfa' ? 'font-mono tracking-widest' : ''}
              />
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50/60 p-2.5 text-xs text-red-800">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              Confirming keeps destructive actions available for 5 minutes.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => close(false)} disabled={busy}>Cancel</Button>
            <Button onClick={confirm} disabled={busy || !secret.trim()}>
              {busy ? 'Checking…' : 'Confirm'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ReauthContext.Provider>
  );
};

export const useReauth = () => {
  const ctx = useContext(ReauthContext);
  // A no-op fallback would silently drop the retry and make destructive actions look
  // broken, so this is loud.
  if (!ctx) throw new Error('useReauth must be used inside <ReauthProvider>');
  return ctx;
};

export default ReauthContext;
