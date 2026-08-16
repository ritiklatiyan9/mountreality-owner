import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Settings as SettingsIcon, Plug, RotateCcw, Loader2, Info, Check, X,
  AlertTriangle, Power,
} from 'lucide-react';
import { api } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { StatCard } from '@/components/StatCard';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const Settings = () => {
  const { can } = useAuth();
  const [data, setData] = useState({ groups: [], integrations: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [group, setGroup] = useState('general');
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const canEdit = can('settings.update');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.get('/owner/settings');
      setData(d);
      if (d.groups.length && !d.groups.some((g) => g.key === group)) setGroup(d.groups[0].key);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [group]);

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useRefreshSignal(load);

  const openEdit = (s) => {
    setEditing(s);
    setDraft(s.value_type === 'boolean' ? String(s.value) : String(s.value ?? ''));
    setReason('');
  };

  const save = async () => {
    setSaving(true);
    try {
      let value = draft;
      if (editing.value_type === 'number') value = Number(draft);
      if (editing.value_type === 'boolean') value = draft === 'true';
      const d = await api.patch(`/owner/settings/${editing.key}`, { value, reason });
      toast.success(d.message, { description: d.warning || (d.requires_restart ? 'Requires a restart to take effect.' : undefined) });
      setEditing(null);
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const reset = async (s) => {
    const r = window.prompt(`Reset "${s.label}" to its default?\n\nReason:`);
    if (!r?.trim()) return;
    try {
      const d = await api.post(`/owner/settings/${s.key}/reset`, { reason: r });
      toast.success(d.message);
      load();
    } catch (err) { toast.error(err.message); }
  };

  const active = data.groups.find((g) => g.key === group);
  const s = data.summary || {};

  const renderValue = (st) => {
    if (st.value_type === 'boolean') {
      return <Badge variant="outline" className={cn('text-[11px]',
        st.value ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-50 text-slate-600')}>
        {st.value ? 'Enabled' : 'Disabled'}
      </Badge>;
    }
    const str = String(st.value ?? '');
    return <span className={cn('text-sm', !str && 'text-muted-foreground/60')}>{str || 'Not set'}</span>;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Platform Settings</h2>
        <p className="text-sm text-muted-foreground">
          Platform-wide configuration, grouped by responsibility.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Credentials are never stored here — integrations below report only whether they
          are configured in the environment. Settings marked <span className="font-medium">Not wired</span> are
          recorded but no running code reads them yet, so changing them does not alter behaviour.
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={SettingsIcon} label="Settings" value={s.total || 0} hint={`${data.groups.length} groups`} />
          <StatCard icon={Check} label="Customised" value={s.customised || 0} hint="changed from default" tone="success" />
          <StatCard icon={Power} label="Wired to code" value={s.enforced || 0} hint={`of ${s.total || 0}`} tone="warning" />
          <StatCard icon={Plug} label="Integrations" value={`${s.integrations_configured || 0}/${data.integrations.length}`} />
        </div>
      )}

      {/* ---------- Integrations ---------- */}
      <Card className="border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base"><Plug className="h-4 w-4 text-primary" /> Integrations</CardTitle>
          <CardDescription>Configured in the environment, not stored in the database.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-1.5">
          {loading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}
          {data.integrations.map((i) => (
            <div key={i.key} className={cn('flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3',
              !i.configured && 'border-amber-200 bg-amber-50/50')}>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-medium">
                  {i.configured
                    ? <Check className="h-3.5 w-3.5 text-emerald-600" />
                    : <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />}
                  {i.label}
                </p>
                {i.note && !i.configured && <p className="mt-0.5 text-xs text-amber-700">{i.note}</p>}
                <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  {i.variables.map((v) => (
                    <span key={v} className={cn(i.missing?.includes(v) && 'text-amber-700 line-through')}>{v} </span>
                  ))}
                </p>
                {i.missing?.length > 0 && (
                  <p className="mt-0.5 text-[11px] text-amber-700">Missing: {i.missing.join(', ')}</p>
                )}
              </div>
              <Badge variant="outline" className={cn('text-[11px]',
                i.configured ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700')}>
                {i.configured ? 'Configured' : 'Not configured'}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* ---------- Settings by group ---------- */}
      <Card className="overflow-hidden border-border/60">
        <div className="border-b bg-muted/30 p-4">
          <Tabs value={group} onValueChange={setGroup}>
            <TabsList className="flex-wrap">
              {data.groups.map((g) => (
                <TabsTrigger key={g.key} value={g.key} className="text-xs">{g.label}</TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          {active && <p className="mt-2 text-xs text-muted-foreground">{active.description}</p>}
        </div>

        <CardContent className="space-y-2 p-4">
          {loading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}

          {active?.settings.map((st) => {
            const customised = JSON.stringify(st.value) !== JSON.stringify(st.default_value);
            return (
              <div key={st.key} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{st.label}</p>
                    {!st.is_enforced && (
                      <Badge variant="outline" className="border-slate-200 bg-slate-50 text-[10px] text-slate-600">Not wired</Badge>
                    )}
                    {st.requires_restart && (
                      <Badge variant="outline" className="border-violet-200 bg-violet-50 text-[10px] text-violet-700">Restart</Badge>
                    )}
                    {customised && (
                      <Badge variant="outline" className="border-indigo-200 bg-indigo-50 text-[10px] text-indigo-700">Customised</Badge>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{st.key}</p>
                  {st.description && <p className="mt-1 text-xs text-muted-foreground">{st.description}</p>}
                  {st.updated_by_name && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Last changed by {st.updated_by_name} · {formatDateTime(st.updated_at)}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <div className="min-w-[110px] text-right">{renderValue(st)}</div>
                  <Button variant="outline" size="sm" className="h-8" disabled={!canEdit} onClick={() => openEdit(st)}>
                    Edit
                  </Button>
                  {customised && (
                    <Button variant="ghost" size="icon" className="h-8 w-8" disabled={!canEdit}
                      title="Reset to default" onClick={() => reset(st)}>
                      <RotateCcw className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* ---------- Edit ---------- */}
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          {editing && (
            <>
              <DialogHeader>
                <DialogTitle>{editing.label}</DialogTitle>
                <DialogDescription>{editing.description || editing.key}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label>Value</Label>
                  {editing.value_type === 'boolean' ? (
                    <Select value={draft} onValueChange={setDraft}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="true">Enabled</SelectItem>
                        <SelectItem value="false">Disabled</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input type={editing.value_type === 'number' ? 'number' : 'text'}
                      value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
                  )}
                  <p className="text-xs text-muted-foreground">
                    Default: <span className="font-mono">{JSON.stringify(editing.default_value)}</span>
                  </p>
                </div>

                {!editing.is_enforced && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    No running code reads this setting yet — saving records the value but
                    does not change platform behaviour.
                  </div>
                )}
                {editing.requires_restart && (
                  <div className="rounded-lg border border-violet-200 bg-violet-50 p-3 text-xs text-violet-800">
                    Requires a service restart to take effect.
                  </div>
                )}

                <Separator />
                <div className="space-y-2">
                  <Label>Reason (required, recorded in the audit log)</Label>
                  <Input value={reason} onChange={(e) => setReason(e.target.value)} />
                </div>
              </div>
              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>Cancel</Button>
                <Button disabled={saving || !reason.trim()} onClick={save}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Settings;
