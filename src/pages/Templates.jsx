import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Mail, Eye, Send, Check, RotateCcw, History, Info, TriangleAlert, FileCode,
} from 'lucide-react';
import { api } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { StatCard } from '@/components/StatCard';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * Notification templates (spec §13).
 *
 * The page's job is to make two things unmissable: which copy customers are actually
 * receiving right now, and what a change will look like before it goes live.
 */
const Templates = () => {
  const { can } = useAuth();
  const [data, setData] = useState({ events: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ subject: '', body: '' });
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [testTo, setTestTo] = useState('');
  const [history, setHistory] = useState(null);

  const canPublish = can('notification.publish');

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await api.get('/owner/templates')); }
    catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  /** Sample values declared on the template drive the preview. */
  const sampleFor = (event) => {
    const latest = event?.versions?.[0];
    const vars = Array.isArray(latest?.variables) ? latest.variables : [];
    return Object.fromEntries(vars.map((v) => [v.key, v.sample ?? `<${v.key}>`]));
  };

  const openEditor = (event) => {
    const latest = event.versions[0];
    setForm({ subject: latest?.subject || '', body: latest?.body || '' });
    setPreview(null);
    setEditing(event);
  };

  const runPreview = async () => {
    try {
      setPreview(await api.post('/owner/templates/preview', {
        subject: form.subject, body: form.body, sample: sampleFor(editing),
      }));
    } catch (err) { toast.error(err.message); }
  };

  const save = async (activate) => {
    setSaving(true);
    try {
      const latest = editing.versions[0];
      const d = await api.post('/owner/templates', {
        event_key: editing.key,
        subject: form.subject,
        body: form.body,
        variables: latest?.variables || [],
        activate,
      });
      toast.success(d.message);
      setEditing(null);
      load();
    } catch (err) { toast.error(err.message, { duration: 8000 }); }
    finally { setSaving(false); }
  };

  const setLive = async (versionId, live) => {
    setSaving(true);
    try {
      const d = await api.post(`/owner/templates/${versionId}/${live ? 'activate' : 'deactivate'}`);
      toast.success(d.message);
      setHistory(null);
      load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const sendTest = async () => {
    setSaving(true);
    try {
      const d = await api.post('/owner/templates/test', {
        to: testTo, event_key: editing.key,
        subject: form.subject, body: form.body, sample: sampleFor(editing),
      });
      toast.success(d.message);
      setTestTo('');
    } catch (err) { toast.error(err.message, { duration: 8000 }); }
    finally { setSaving(false); }
  };

  const s = data.summary || {};

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Notification Templates</h2>
        <p className="text-sm text-muted-foreground">
          The copy customers receive for each automated message.
        </p>
      </div>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          {/* The fallback is the whole safety story — say it on the page, not just in code. */}
          <span className="font-medium">Every message has built-in copy shipped with the app.</span>{' '}
          An event uses that until you publish a template, and falls back to it if a template
          cannot render — so a template mistake never stops a message being delivered.
        </AlertDescription>
      </Alert>

      {loading && !data.events.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={Mail} label="Events" value={s.events || 0} hint="that this app sends" />
          <StatCard icon={FileCode} label="Using a template" value={s.using_template || 0} tone="success" />
          <StatCard icon={RotateCcw} label="Using built-in copy" value={s.using_builtin || 0} />
          <StatCard icon={History} label="Versions saved" value={s.total_versions || 0} />
        </div>
      )}

      {loading && !data.events.length ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
      ) : (
        <div className="space-y-3">
          {data.events.map((e) => (
            <Card key={e.key} className="border-border/60">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{e.label}</p>
                    <code className="rounded bg-muted px-1.5 py-0.5 text-[11px]">{e.key}</code>
                    {e.status === 'template'
                      ? <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[11px] text-emerald-700">
                          Template v{e.active_version}
                        </Badge>
                      : <Badge variant="outline" className="text-[11px] text-muted-foreground">Built-in copy</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{e.audience}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground/80">Sent by {e.sent_by}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-1.5">
                  {e.versions.length > 1 && (
                    <Button variant="ghost" size="sm" className="h-8 gap-1.5" onClick={() => setHistory(e)}>
                      <History className="h-3.5 w-3.5" /> {e.versions.length} versions
                    </Button>
                  )}
                  <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => openEditor(e)}>
                    <Eye className="h-3.5 w-3.5" /> {canPublish ? 'Edit' : 'View'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ---------- editor ---------- */}
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{editing?.label}</DialogTitle>
            <DialogDescription>
              {editing?.status === 'template'
                ? `Currently live: version ${editing.active_version}. Saving creates a new version.`
                : 'This event currently uses the built-in copy. Saving creates version 1 of a template.'}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Subject</Label>
                <Input value={form.subject} className="font-mono text-xs"
                  onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Body (HTML)</Label>
                <textarea value={form.body} rows={16} spellCheck={false}
                  onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                  className="w-full rounded-lg border border-input bg-background p-3 font-mono text-xs leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              </div>

              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Variables</p>
                <div className="mt-2 space-y-1">
                  {(editing?.versions?.[0]?.variables || []).map((v) => (
                    <div key={v.key} className="flex items-baseline gap-2 text-xs">
                      <code className="shrink-0 rounded bg-background px-1.5 py-0.5">
                        {v.raw ? `{{{${v.key}}}}` : `{{${v.key}}}`}
                      </code>
                      <span className="text-muted-foreground">{v.description}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  <code>{'{{x}}'}</code> escapes HTML · <code>{'{{{x}}}'}</code> inserts raw HTML ·
                  {' '}<code>{'{{#x}}…{{/x}}'}</code> shows the block only when <code>x</code> has a value.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Preview</Label>
                <Button variant="outline" size="sm" className="h-7 gap-1.5" onClick={runPreview}>
                  <Eye className="h-3.5 w-3.5" /> Render with sample data
                </Button>
              </div>

              {preview ? (
                <>
                  <div className="rounded-lg border bg-muted/30 px-3 py-2">
                    <p className="text-[11px] text-muted-foreground">Subject</p>
                    <p className="text-sm font-medium">{preview.subject}</p>
                  </div>
                  {preview.placeholders_without_sample?.length > 0 && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/60 p-2.5 text-xs text-amber-800">
                      <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        No sample value for {preview.placeholders_without_sample.map((p) => `{{${p}}}`).join(', ')} —
                        these render empty. Check the spelling against the variable list.
                      </span>
                    </div>
                  )}
                  {/* Rendered in an iframe so template markup cannot restyle the panel. */}
                  <iframe title="Template preview" sandbox=""
                    srcDoc={`<body style="margin:0;font-family:system-ui">${preview.html}</body>`}
                    className="h-[380px] w-full rounded-lg border bg-white" />
                </>
              ) : (
                <div className="flex h-[420px] items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">
                  Render to see how this will look.
                </div>
              )}

              {canPublish && (
                <div className="space-y-1.5 rounded-lg border p-3">
                  <Label className="text-xs">Send a test to one address</Label>
                  <div className="flex gap-2">
                    <Input value={testTo} placeholder="you@example.com" className="h-8 text-xs"
                      onChange={(e) => setTestTo(e.target.value)} />
                    <Button variant="outline" size="sm" className="h-8 shrink-0 gap-1.5"
                      disabled={saving || !testTo.trim()} onClick={sendTest}>
                      <Send className="h-3.5 w-3.5" /> Send
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>Close</Button>
            {canPublish && (
              <>
                <Button variant="outline" onClick={() => save(false)} disabled={saving || !form.body.trim()}>
                  Save as draft
                </Button>
                <Button onClick={() => save(true)} disabled={saving || !form.body.trim()}>
                  {saving ? 'Saving…' : 'Save and make live'}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------- version history ---------- */}
      <Dialog open={Boolean(history)} onOpenChange={(o) => !o && setHistory(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{history?.label} — versions</DialogTitle>
            <DialogDescription>
              Versions are never edited in place, so any earlier one can be made live again.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {(history?.versions || []).map((v) => (
              <div key={v.id} className={cn('flex items-center justify-between rounded-lg border p-3',
                v.is_active && 'border-emerald-200 bg-emerald-50/40')}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium">Version {v.version}</p>
                    {v.is_active && (
                      <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[10px] text-emerald-700">
                        Live
                      </Badge>
                    )}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {v.created_by_name ? `${v.created_by_name} · ` : ''}{formatDateTime(v.created_at)}
                  </p>
                </div>
                {canPublish && (
                  <Button variant="outline" size="sm" className="h-8 shrink-0 gap-1.5" disabled={saving}
                    onClick={() => setLive(v.id, !v.is_active)}>
                    {v.is_active
                      ? <><RotateCcw className="h-3.5 w-3.5" /> Revert to built-in</>
                      : <><Check className="h-3.5 w-3.5" /> Make live</>}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Templates;
