import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  ShieldAlert, Monitor, Users, Lock, Search, X, LogOut, Ban, Unlock,
  Loader2, AlertTriangle, KeyRound, Info,
} from 'lucide-react';
import { api } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useReauth } from '@/context/ReauthContext';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { useUrlState } from '@/hooks/useUrlState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { StatCard } from '@/components/StatCard';
import ApiKeysPanel from '@/components/security/ApiKeysPanel';
import IpRulesPanel from '@/components/security/IpRulesPanel';
import { formatDateTime, initials } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Condense a user-agent into something scannable. */
const deviceOf = (ua = '') => {
  if (/iPhone|iPad/i.test(ua)) return 'iOS';
  if (/Android/i.test(ua)) return 'Android';
  if (/Macintosh/i.test(ua)) return 'macOS';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Linux/i.test(ua)) return 'Linux';
  if (/curl/i.test(ua)) return 'CLI';
  return 'Unknown';
};

const Security = () => {
  const { can, user } = useAuth();
  const { elevated } = useReauth();
  // Tab and filters in the URL (spec 22) so a colleague can be sent straight to,
  // say, the API keys tab rather than told which three controls to click.
  const [urlState, setUrlState] = useUrlState({ tab: 'sessions', state: 'active', q: '' });
  const tab = urlState.tab;
  const setTab = (v) => setUrlState({ tab: v });
  const [sessions, setSessions] = useState({ sessions: [], summary: {} });
  const [accounts, setAccounts] = useState({ accounts: [], summary: {}, capabilities: {} });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(urlState.q);
  const state = urlState.state;
  const setState = (v) => setUrlState({ state: v });
  const [confirm, setConfirm] = useState(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const canAct = can('security.revoke_session');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (state !== 'all') p.set('state', state);
      if (query.trim()) p.set('q', query.trim());
      const [s, a] = await Promise.all([
        api.get(`/owner/security/sessions?${p.toString()}`),
        api.get('/owner/security/accounts'),
      ]);
      setSessions(s);
      setAccounts(a);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [state, query]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  // Persist the settled search term only — one URL rewrite per keystroke would bury
  // the back button.
  useEffect(() => {
    const t = setTimeout(() => setUrlState({ q: query.trim() }), 300);
    return () => clearTimeout(t);
  }, [query]);
  useRefreshSignal(load);

  const run = async () => {
    if (!reason.trim() && confirm.needsReason !== false) {
      toast.error('A reason is required');
      return;
    }
    setSaving(true);
    try {
      // Destructive security actions need a fresh identity check (spec 15);
      // elevated() prompts and retries this exact call if the server asks.
      const d = await elevated(() => api.post(confirm.path, { ...confirm.body, reason }));
      toast.success(d.message, { description: d.caveat || d.effect });
      setConfirm(null);
      setReason('');
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const s = sessions.summary || {};
  const a = accounts.summary || {};
  const caps = accounts.capabilities || {};

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Security &amp; Sessions</h2>
        <p className="text-sm text-muted-foreground">
          Who is signed in, from where, and how to cut access off.
        </p>
      </div>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          <span className="font-medium">Revoking one session ends that device's refresh</span>, but an
          access token already issued to it stays valid until it expires. To cut a user off
          immediately, use <span className="font-medium">Revoke all</span> — that invalidates every
          outstanding token at once.
        </AlertDescription>
      </Alert>

      {/* Name only what is genuinely missing — MFA now exists, so listing it here
          would understate the platform and send owners looking for a control elsewhere. */}
      {!loading && (() => {
        const missing = [
          !caps.mfa && 'MFA',
          !caps.api_keys && 'API keys',
          !caps.impersonation && 'impersonation sessions',
          !caps.ip_restrictions && 'IP restrictions',
        ].filter(Boolean);
        if (!missing.length) return null;
        return (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-800">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              This platform has no {missing.join(', ').replace(/, ([^,]*)$/, ' or $1')} implemented,
              so those parts of the security spec cannot be managed here yet.
            </span>
          </div>
        );
      })()}

      {loading && !sessions.sessions.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={Monitor} label="Active sessions" value={s.active || 0} hint={`${s.total || 0} recorded`} />
          <StatCard icon={Users} label="Signed-in users" value={a.with_sessions || 0} hint={`${a.total || 0} accounts`} />
          <StatCard icon={Lock} label="Locked" value={a.locked || 0} hint={`${a.with_failures || 0} with failures`} tone="warning" />
          <StatCard icon={Ban} label="Disabled" value={a.disabled || 0} tone="danger" />
        </div>
      )}

      <Card className="overflow-hidden border-border/60">
        <div className="flex flex-col gap-3 border-b bg-muted/30 p-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="sessions" className="text-xs sm:text-sm">Sessions</TabsTrigger>
              <TabsTrigger value="accounts" className="text-xs sm:text-sm">Accounts</TabsTrigger>
              <TabsTrigger value="keys" className="text-xs sm:text-sm">API keys</TabsTrigger>
              <TabsTrigger value="ip" className="text-xs sm:text-sm">IP rules</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className={cn('flex items-center gap-2', (tab === 'keys' || tab === 'ip') && 'hidden')}>
            {tab === 'sessions' && (
              <Tabs value={state} onValueChange={setState}>
                <TabsList>
                  <TabsTrigger value="active" className="text-xs">Active</TabsTrigger>
                  <TabsTrigger value="ended" className="text-xs">Ended</TabsTrigger>
                  <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
                </TabsList>
              </Tabs>
            )}
            <div className="relative w-full lg:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="User, org or IP…" value={query}
                onChange={(e) => setQuery(e.target.value)} className="h-9 bg-card pl-9" />
            </div>
            {query && (
              <Button variant="ghost" size="sm" className="h-9 gap-1 text-muted-foreground" onClick={() => setQuery('')}>
                <X className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>

        <CardContent className="p-0">
          {/* These two tabs own their loading and data — the shared session/account
              fetch above has nothing they need. */}
          {tab === 'keys' ? (
            <ApiKeysPanel canManage={can('security.rotate_key')} />
          ) : tab === 'ip' ? (
            <IpRulesPanel canManage={can('security.rotate_key')} />
          ) : loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
            </div>
          ) : tab === 'sessions' ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-3 pl-4">User</TableHead>
                    <TableHead className="py-3">Organisation</TableHead>
                    <TableHead className="py-3">Device</TableHead>
                    <TableHead className="py-3">IP</TableHead>
                    <TableHead className="py-3">Last seen</TableHead>
                    <TableHead className="py-3">State</TableHead>
                    <TableHead className="py-3 pr-4 text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sessions.sessions.length === 0 && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={7} className="py-16 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                          <Monitor className="h-6 w-6 text-muted-foreground/60" />
                        </div>
                        <p className="mt-3 text-sm font-medium">No sessions</p>
                      </TableCell>
                    </TableRow>
                  )}
                  {sessions.sessions.map((sess) => (
                    <TableRow key={sess.id}>
                      <TableCell className="py-3 pl-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">
                            {initials(sess.user_name)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{sess.user_name || 'Unknown'}</p>
                            <p className="truncate text-xs text-muted-foreground">{sess.user_email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="py-3 text-sm">
                        {sess.organization_name || <span className="text-muted-foreground/60">—</span>}
                      </TableCell>
                      <TableCell className="py-3">
                        <Badge variant="secondary" className="text-[11px]">{deviceOf(sess.user_agent)}</Badge>
                      </TableCell>
                      <TableCell className="py-3 font-mono text-xs">{sess.ip_address}</TableCell>
                      <TableCell className="py-3 text-xs text-muted-foreground">
                        {formatDateTime(sess.last_seen_at || sess.login_time)}
                      </TableCell>
                      <TableCell className="py-3">
                        {sess.is_active
                          ? <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[11px] text-emerald-700">Active</Badge>
                          : <Badge variant="outline" className="text-[11px] text-muted-foreground">Ended</Badge>}
                      </TableCell>
                      <TableCell className="py-3 pr-4 text-right">
                        <Button variant="outline" size="sm" className="h-8 gap-1.5"
                          disabled={!canAct || !sess.is_active}
                          onClick={() => { setReason(''); setConfirm({
                            title: 'Revoke this session?',
                            body: {},
                            path: `/owner/security/sessions/${sess.id}/revoke`,
                            detail: `${sess.user_email} · ${deviceOf(sess.user_agent)} · ${sess.ip_address}`,
                            impact: 'That device can no longer refresh. An access token already issued to it remains valid until it expires.',
                          }); }}>
                          <LogOut className="h-3.5 w-3.5" /> Revoke
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-3 pl-4">Account</TableHead>
                    <TableHead className="py-3">Role</TableHead>
                    <TableHead className="py-3 text-center">Sessions</TableHead>
                    <TableHead className="py-3 text-center">Failed</TableHead>
                    <TableHead className="py-3">Last login</TableHead>
                    <TableHead className="py-3">State</TableHead>
                    <TableHead className="py-3">MFA</TableHead>
                    <TableHead className="py-3 pr-4 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {accounts.accounts.map((acc) => (
                    <TableRow key={acc.id}>
                      <TableCell className="py-3 pl-4">
                        <p className="truncate text-sm font-medium">
                          {acc.name}
                          {acc.id === user?.id && <span className="ml-1.5 text-xs text-muted-foreground">(you)</span>}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {acc.email}{acc.organization_name ? ` · ${acc.organization_name}` : ''}
                        </p>
                      </TableCell>
                      <TableCell className="py-3">
                        <Badge variant="secondary" className="text-[11px]">{acc.role}</Badge>
                      </TableCell>
                      <TableCell className="py-3 text-center text-sm tabular-nums">{acc.active_sessions}</TableCell>
                      <TableCell className="py-3 text-center text-sm tabular-nums">
                        <span className={cn((acc.failed_login_count || 0) > 0 && 'font-medium text-amber-600')}>
                          {acc.failed_login_count || 0}
                        </span>
                      </TableCell>
                      <TableCell className="py-3 text-xs text-muted-foreground">
                        {acc.last_login_at ? formatDateTime(acc.last_login_at) : 'Never'}
                      </TableCell>
                      <TableCell className="py-3">
                        {!acc.is_active
                          ? <Badge variant="outline" className="border-red-200 bg-red-50 text-[11px] text-red-700">Disabled</Badge>
                          : acc.is_locked
                            ? <Badge variant="outline" className="border-amber-200 bg-amber-50 text-[11px] text-amber-700">Locked</Badge>
                            : <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[11px] text-emerald-700">Active</Badge>}
                      </TableCell>
                      <TableCell className="py-3">
                        {acc.mfa_enabled
                          ? <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[11px] text-emerald-700">On</Badge>
                          : <Badge variant="outline" className="text-[11px] text-muted-foreground">Off</Badge>}
                      </TableCell>
                      <TableCell className="py-3 pr-4">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Button variant="outline" size="sm" className="h-8 gap-1" disabled={!canAct}
                            onClick={() => { setReason(''); setConfirm({
                              title: acc.mfa_enabled ? `Turn off MFA for ${acc.name}?` : `Turn on MFA for ${acc.name}?`,
                              body: { enabled: !acc.mfa_enabled },
                              path: `/owner/security/users/${acc.id}/mfa`,
                              detail: acc.email,
                              // Enabling is refused server-side if SMTP cannot authenticate,
                              // because a code that never arrives locks the account out.
                              impact: acc.mfa_enabled
                                ? 'This account will sign in with a password alone again.'
                                : 'Each sign-in will require a code emailed to this address. If that inbox is unreachable, the account cannot sign in.',
                            }); }}>
                            <KeyRound className="h-3.5 w-3.5" /> {acc.mfa_enabled ? 'Disable MFA' : 'Enable MFA'}
                          </Button>
                          {acc.is_locked && (
                            <Button variant="outline" size="sm" className="h-8 gap-1" disabled={!canAct}
                              onClick={() => { setReason(''); setConfirm({
                                title: `Unlock ${acc.name}?`, body: {},
                                path: `/owner/security/users/${acc.id}/unlock`,
                                detail: acc.email,
                                impact: 'Clears the lockout and resets the failed attempt counter.',
                              }); }}>
                              <Unlock className="h-3.5 w-3.5" /> Unlock
                            </Button>
                          )}
                          <Button variant="outline" size="sm" className="h-8 gap-1"
                            disabled={!canAct || acc.id === user?.id || acc.active_sessions === 0}
                            onClick={() => { setReason(''); setConfirm({
                              title: `Revoke all sessions for ${acc.name}?`, body: {},
                              path: `/owner/security/users/${acc.id}/revoke-all`,
                              detail: `${acc.email} · ${acc.active_sessions} active session(s)`,
                              impact: 'Every outstanding access token for this user is invalidated immediately. They must sign in again everywhere.',
                            }); }}>
                            <LogOut className="h-3.5 w-3.5" /> Revoke all
                          </Button>
                          <Button variant={acc.is_active ? 'destructive' : 'outline'} size="sm" className="h-8 gap-1"
                            disabled={!canAct || acc.id === user?.id}
                            onClick={() => { setReason(''); setConfirm({
                              title: acc.is_active ? `Disable ${acc.name}?` : `Re-enable ${acc.name}?`,
                              body: { disable: acc.is_active },
                              path: `/owner/security/users/${acc.id}/disable`,
                              detail: acc.email,
                              impact: acc.is_active
                                ? 'The account is disabled and every session is revoked immediately.'
                                : 'The account can sign in again.',
                            }); }}>
                            <Ban className="h-3.5 w-3.5" /> {acc.is_active ? 'Disable' : 'Enable'}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ---------- Confirmation: state target, impact, reason ---------- */}
      <Dialog open={Boolean(confirm)} onOpenChange={(o) => { if (!o) { setConfirm(null); setReason(''); } }}>
        <DialogContent className="sm:max-w-md">
          {confirm && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-destructive" /> {confirm.title}
                </DialogTitle>
                <DialogDescription>{confirm.detail}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <p className="font-medium">What this does</p>
                  <p className="mt-1">{confirm.impact}</p>
                </div>
                <div className="space-y-2">
                  <Label>Reason (required, recorded in the audit log)</Label>
                  <Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
                </div>
              </div>
              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={() => { setConfirm(null); setReason(''); }} disabled={saving}>Cancel</Button>
                <Button variant="destructive" disabled={saving || !reason.trim()} onClick={run}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />} Confirm
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Security;
