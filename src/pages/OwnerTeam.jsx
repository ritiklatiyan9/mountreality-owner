import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Users, ShieldCheck, ShieldAlert, KeyRound, Loader2, ChevronDown, ChevronRight,
  UserCog, Lock,
} from 'lucide-react';
import { api } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { StatCard } from '@/components/StatCard';
import { formatDateTime, initials } from '@/lib/format';
import { cn } from '@/lib/utils';

const CATEGORY_LABEL = {
  organisation: 'Organisation',
  billing: 'Billing',
  support: 'Support',
  security: 'Security',
  system: 'System',
  data: 'Data',
};

const OwnerTeam = () => {
  const { user, can } = useAuth();
  const [staff, setStaff] = useState([]);
  const [summary, setSummary] = useState({ total: 0, assigned: 0, unassigned: 0 });
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [editing, setEditing] = useState(null);
  const [nextRole, setNextRole] = useState('');
  const [saving, setSaving] = useState(false);

  const canManage = can('staff.manage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [staffRes, rolesRes] = await Promise.all([
        api.get('/owner/staff'),
        api.get('/owner/roles'),
      ]);
      setStaff(staffRes.staff);
      setSummary(staffRes.summary);
      setRoles(rolesRes.roles);
      setPermissions(rolesRes.permissions);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const permsByCategory = useMemo(() => permissions.reduce((acc, p) => {
    (acc[p.category] ||= []).push(p);
    return acc;
  }, {}), [permissions]);

  const openEdit = (member) => {
    setEditing(member);
    setNextRole(member.role_key || '');
  };

  const save = async () => {
    if (!nextRole) { toast.error('Choose a role'); return; }
    setSaving(true);
    try {
      const data = await api.put(`/owner/staff/${editing.user_id}`, { role_key: nextRole });
      toast.success(data.message);
      setEditing(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ---------- Header ---------- */}
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Owner Team</h2>
        <p className="text-sm text-muted-foreground">
          Staff roles and granular permissions for the Owner Panel.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Permissions are enforced on the server for every route — the interface only
          hides what you cannot use. Access is deny-by-default: a panel account with no
          role assigned can do nothing.
        </span>
      </div>

      {/* ---------- Summary ---------- */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={Users} label="Panel accounts" value={summary.total} />
          <StatCard icon={ShieldCheck} label="Role assigned" value={summary.assigned} tone="success" />
          <StatCard icon={ShieldAlert} label="No role" value={summary.unassigned} hint="cannot act" tone="danger" />
          <StatCard icon={KeyRound} label="Permissions" value={permissions.length} hint={`${roles.length} roles`} tone="warning" />
        </div>
      )}

      {/* ---------- Staff directory ---------- */}
      <Card className="overflow-hidden border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Staff directory</CardTitle>
          <CardDescription>Everyone who can open the Owner Panel</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-3 pl-4">Member</TableHead>
                    <TableHead className="py-3">Role</TableHead>
                    <TableHead className="py-3">Assigned</TableHead>
                    <TableHead className="py-3">Last login</TableHead>
                    <TableHead className="py-3 pr-4 text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staff.map((m) => (
                    <TableRow key={m.user_id}>
                      <TableCell className="py-3 pl-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">
                            {initials(m.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">
                              {m.name}
                              {m.user_id === user?.id && <span className="ml-1.5 text-xs text-muted-foreground">(you)</span>}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        {m.role_key ? (
                          <>
                            <Badge variant="secondary" className="font-medium">{m.role_name}</Badge>
                            {m.override_count > 0 && (
                              <p className="mt-1 text-xs text-amber-600">{m.override_count} override(s)</p>
                            )}
                          </>
                        ) : (
                          <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700">No role</Badge>
                        )}
                      </TableCell>
                      <TableCell className="py-3 text-sm">
                        {m.assigned_at ? (
                          <>
                            <p>{formatDateTime(m.assigned_at)}</p>
                            {m.assigned_by_name && <p className="text-xs text-muted-foreground">by {m.assigned_by_name}</p>}
                          </>
                        ) : <span className="text-muted-foreground/60">—</span>}
                      </TableCell>
                      <TableCell className="py-3 text-sm">
                        {m.last_login ? formatDateTime(m.last_login) : <span className="text-muted-foreground/60">Never</span>}
                      </TableCell>
                      <TableCell className="py-3 pr-4 text-right">
                        <Button
                          variant="outline" size="sm" className="h-8 gap-1.5"
                          disabled={!canManage} onClick={() => openEdit(m)}
                        >
                          <UserCog className="h-3.5 w-3.5" /> Change role
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ---------- Role catalogue ---------- */}
      <Card className="border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Roles &amp; permissions</CardTitle>
          <CardDescription>What each role can do by default</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {loading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}

          {roles.map((role) => {
            const open = expanded === role.key;
            return (
              <div key={role.key} className="rounded-lg border">
                <button
                  type="button"
                  onClick={() => setExpanded(open ? null : role.key)}
                  className="flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-muted/50"
                >
                  {open ? <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                        : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{role.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{role.description}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant="outline" className="text-xs">{role.permissions.length} permissions</Badge>
                    {role.staff_count > 0 && (
                      <Badge variant="secondary" className="text-xs">{role.staff_count} assigned</Badge>
                    )}
                  </div>
                </button>

                {open && (
                  <div className="border-t bg-muted/20 p-3">
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {Object.entries(permsByCategory).map(([cat, list]) => {
                        const held = list.filter((p) => role.permissions.includes(p.key));
                        if (held.length === 0) return null;
                        return (
                          <div key={cat}>
                            <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
                              {CATEGORY_LABEL[cat] || cat}
                            </p>
                            <ul className="space-y-1">
                              {held.map((p) => (
                                <li key={p.key} className="flex items-start gap-1.5 text-xs">
                                  <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600" />
                                  <span className="font-mono">{p.key}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* ---------- Change role ---------- */}
      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          {editing && (
            <>
              <DialogHeader>
                <DialogTitle>Change role</DialogTitle>
                <DialogDescription>{editing.name} · {editing.email}</DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="role">Owner Panel role</Label>
                  <Select value={nextRole} onValueChange={setNextRole}>
                    <SelectTrigger id="role"><SelectValue placeholder="Select a role" /></SelectTrigger>
                    <SelectContent>
                      {roles.map((r) => <SelectItem key={r.key} value={r.key}>{r.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

                {nextRole && (
                  <>
                    <Separator />
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {roles.find((r) => r.key === nextRole)?.description}
                      </p>
                      <p className="mt-2 text-sm">
                        <span className="font-medium">{roles.find((r) => r.key === nextRole)?.permissions.length}</span>
                        <span className="text-muted-foreground"> permissions granted</span>
                      </p>
                    </div>
                  </>
                )}

                {editing.user_id === user?.id && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">
                    You cannot change your own Platform Owner role — the server blocks
                    self-demotion so the panel is never left without an administrator.
                  </p>
                )}
              </div>

              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>Cancel</Button>
                <Button onClick={save} disabled={saving || !nextRole || nextRole === editing.role_key}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCog className="h-4 w-4" />} Save role
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OwnerTeam;
