import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Search, X, IndianRupee, CheckCircle2, XCircle, Clock, Webhook,
  AlertTriangle, ChevronLeft, ChevronRight, Info, ReceiptText, Download, FileText, Undo2,
} from 'lucide-react';
import { api } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { useUrlState } from '@/hooks/useUrlState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { StatCard } from '@/components/StatCard';
import { formatINR, formatDateTime, formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 25;

const STATUS_META = {
  captured:   { label: 'Captured',   icon: CheckCircle2, pill: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  authorized: { label: 'Authorized', icon: Clock,        pill: 'border-indigo-200 bg-indigo-50 text-indigo-700' },
  created:    { label: 'Abandoned',  icon: Clock,        pill: 'border-slate-200 bg-slate-50 text-slate-600' },
  failed:     { label: 'Failed',     icon: XCircle,      pill: 'border-red-200 bg-red-50 text-red-700' },
  refunded:   { label: 'Refunded',   icon: IndianRupee,  pill: 'border-amber-200 bg-amber-50 text-amber-700' },
};

const StatusPill = ({ status }) => {
  const m = STATUS_META[status] || STATUS_META.created;
  const Icon = m.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium', m.pill)}>
      <Icon className="h-3 w-3" /> {m.label}
    </span>
  );
};

const Row = ({ label, value, mono }) => (
  <div>
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className={cn('mt-0.5 break-words text-sm', mono && 'font-mono text-xs', !value && 'text-muted-foreground/60')}>
      {value || '—'}
    </p>
  </div>
);

const Payments = () => {
  const { can } = useAuth();
  const [data, setData] = useState({ transactions: [], total: 0, facets: {} });
  const [recon, setRecon] = useState(null);
  const [loading, setLoading] = useState(true);
  // Filters live in the URL (spec §22) so a filtered ledger view can be refreshed,
  // bookmarked and handed to a colleague as a link.
  const [urlState, setUrlState] = useUrlState({ q: '', status: 'all', offset: 0 });
  const status = urlState.status;
  const offset = Number(urlState.offset) || 0;
  const setStatus = (v) => setUrlState({ status: v, offset: 0 });
  const setOffset = (v) => setUrlState({ offset: v });

  // The text box stays local so each keystroke does not rewrite the URL; the debounced
  // value is what gets persisted and queried.
  const [query, setQuery] = useState(urlState.q);
  const [debounced, setDebounced] = useState(urlState.q);
  const [active, setActive] = useState(null);
  const [busy, setBusy] = useState(false);
  const [refundInfo, setRefundInfo] = useState(null);
  const [refunding, setRefunding] = useState(null);
  const [refundForm, setRefundForm] = useState({ amount: '', reason: '' });

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(query);
      // Persist the settled search term, and go back to page one — page 4 of the old
      // results is meaningless against a new query.
      setUrlState({ q: query.trim(), offset: 0 });
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const params = useMemo(() => {
    const p = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
    if (debounced.trim()) p.set('q', debounced.trim());
    if (status !== 'all') p.set('status', status);
    return p;
  }, [debounced, status, offset]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ledger, reconciliation] = await Promise.all([
        api.get(`/owner/payments?${params.toString()}`),
        api.get('/owner/payments/reconciliation'),
      ]);
      setData(ledger);
      setRecon(reconciliation);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const openDetail = async (id) => {
    try {
      const detail = await api.get(`/owner/payments/${id}`);
      setActive(detail);
      // Refundable balance is a separate read so the dialog shows what is ACTUALLY left
      // rather than assuming the full amount — a partially refunded payment must not
      // offer the whole sum again.
      setRefundInfo(
        detail.transaction?.kind === 'payment'
          && ['captured', 'refunded'].includes(detail.transaction?.status)
          ? await api.get(`/owner/payments/${id}/refundable`).catch(() => null)
          : null
      );
    } catch (err) { toast.error(err.message); }
  };

  const runRefund = async () => {
    setBusy(true);
    try {
      const d = await api.post(`/owner/payments/${refunding.transaction.id}/refund`, {
        amount_inr: Number(refundForm.amount),
        reason: refundForm.reason,
      });
      toast.success(d.message, { duration: 8000 });
      setRefunding(null);
      load();
      // Reopen the detail so the new refund row and balance are visible immediately.
      await openDetail(refunding.transaction.id);
    } catch (err) {
      // Refund failures matter more than most — keep the message on screen.
      toast.error(err.message, { duration: 12000 });
    } finally { setBusy(false); }
  };

  const downloadInvoice = async (invoiceId) => {
    setBusy(true);
    try {
      const name = await api.download(`/owner/invoices/${invoiceId}/pdf`, 'invoice.pdf');
      toast.success(`Downloaded ${name}`);
    } catch (err) { toast.error(err.message); }
    finally { setBusy(false); }
  };

  /** Issue for one payment, or for every captured payment still missing one. */
  const issueFor = async (transactionId) => {
    setBusy(true);
    try {
      const d = await api.post('/owner/invoices/issue',
        transactionId ? { transaction_id: transactionId } : {});
      toast.success(d.message);
      load();
      // Keep the open dialog truthful — it still shows the pre-issue state.
      if (transactionId && active) await openDetail(transactionId);
    } catch (err) { toast.error(err.message); }
    finally { setBusy(false); }
  };

  const isFiltered = Boolean(debounced.trim()) || status !== 'all';
  const page = Math.floor(offset / PAGE_SIZE) + 1;
  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const s = data.facets?.status || {};

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Payments &amp; Invoices</h2>
        <p className="text-sm text-muted-foreground">
          The financial ledger for platform billing — every transaction, reconciled against the provider.
        </p>
      </div>

      {recon && !recon.webhook_configured && (
        <Alert>
          <Webhook className="h-4 w-4" />
          <AlertDescription>
            <span className="font-medium">Webhooks are not configured.</span> Payment status is
            currently only updated by the customer's browser returning from checkout. Set{' '}
            <code className="text-xs">RAZORPAY_WEBHOOK_SECRET</code> and point Razorpay at{' '}
            <code className="text-xs">/billing/webhook</code> to make the provider the source of truth.
          </AlertDescription>
        </Alert>
      )}

      {/* ---------- Totals ---------- */}
      {loading && !recon ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={IndianRupee} label="Net collected" value={formatINR(data.net_collected_inr || 0)}
            hint={`${s.captured?.count || 0} captured`} tone="success" />
          <StatCard icon={Clock} label="Abandoned" value={s.created?.count || 0}
            hint={formatINR(s.created?.amount_inr || 0)} tone="warning" />
          <StatCard icon={XCircle} label="Failed" value={s.failed?.count || 0} tone="danger" />
          <StatCard icon={Webhook} label="Webhook events" value={recon?.webhooks?.received || 0}
            hint={recon?.webhooks?.errored ? `${recon.webhooks.errored} errored` : 'none errored'} />
        </div>
      )}

      {/* ---------- Reconciliation ---------- */}
      {recon && recon.unbilled_subscriptions?.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/40">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base text-amber-900">
              <AlertTriangle className="h-4 w-4" /> Unbilled subscriptions
            </CardTitle>
            <CardDescription className="text-amber-800">
              {recon.unbilled_subscriptions.length} active subscription(s) have no payment record —
              provisioned from the Owner Panel rather than paid through the provider.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {recon.unbilled_subscriptions.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-card p-2.5 text-xs">
                <span className="font-medium">{u.organization_name}</span>
                <span className="text-muted-foreground">
                  {u.plan_name} · {formatINR(u.price_inr)}/{u.billing_cycle === 'annual' ? 'yr' : 'mo'} · until {formatDate(u.current_period_end)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {recon?.missing_from_ledger?.length > 0 && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            {recon.missing_from_ledger.length} paid subscription(s) have no ledger entry — re-run the backfill.
          </AlertDescription>
        </Alert>
      )}

      {/* ---------- Ledger ---------- */}
      <Card className="overflow-hidden border-border/60">
        <div className="flex flex-col gap-3 border-b bg-muted/30 p-4 lg:flex-row lg:items-center lg:justify-between">
          {/* One call, not two: each setUrlState reads the CURRENT params, so a second
              call in the same tick starts from the pre-update value and silently drops
              the first change. setStatus already resets the page. */}
          <Tabs value={status} onValueChange={setStatus}>
            <TabsList>
              <TabsTrigger value="all" className="text-xs sm:text-sm">All</TabsTrigger>
              <TabsTrigger value="captured" className="text-xs sm:text-sm">Captured</TabsTrigger>
              <TabsTrigger value="created" className="text-xs sm:text-sm">Abandoned</TabsTrigger>
              <TabsTrigger value="failed" className="text-xs sm:text-sm">Failed</TabsTrigger>
              <TabsTrigger value="refunded" className="text-xs sm:text-sm">Refunded</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex items-center gap-2">
            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Organisation or provider reference…" value={query}
                onChange={(e) => setQuery(e.target.value)} className="h-9 bg-card pl-9" />
            </div>
            {isFiltered && (
              <Button variant="ghost" size="sm" className="h-9 gap-1 text-muted-foreground"
                onClick={() => { setQuery(''); setStatus('all'); setOffset(0); }}>
                <X className="h-3.5 w-3.5" /> Clear
              </Button>
            )}
          </div>
        </div>

        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-3 pl-4">When</TableHead>
                    <TableHead className="py-3">Organisation</TableHead>
                    <TableHead className="py-3">Type</TableHead>
                    <TableHead className="py-3 text-right">Amount</TableHead>
                    <TableHead className="py-3">Status</TableHead>
                    <TableHead className="py-3">Reference</TableHead>
                    <TableHead className="py-3 pr-4 text-right" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.transactions.length === 0 && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={7} className="py-16 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                          <ReceiptText className="h-6 w-6 text-muted-foreground/60" />
                        </div>
                        <p className="mt-3 text-sm font-medium">No transactions</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {isFiltered ? 'Nothing matches these filters.' : 'Payments will appear here as they are captured.'}
                        </p>
                      </TableCell>
                    </TableRow>
                  )}

                  {data.transactions.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="py-3 pl-4">
                        <p className="whitespace-nowrap text-sm">{formatDateTime(t.occurred_at)}</p>
                        <p className="text-xs text-muted-foreground">#{t.id}</p>
                      </TableCell>
                      <TableCell className="py-3 text-sm">
                        {t.organization_name || <span className="text-muted-foreground/60">Unattributed</span>}
                      </TableCell>
                      <TableCell className="py-3">
                        <Badge variant="secondary" className="text-[11px] capitalize">{t.kind}</Badge>
                        <p className="mt-0.5 text-xs text-muted-foreground">{t.provider}</p>
                      </TableCell>
                      <TableCell className="py-3 text-right text-sm font-medium tabular-nums">
                        {formatINR(t.amount_inr)}
                      </TableCell>
                      <TableCell className="py-3"><StatusPill status={t.status} /></TableCell>
                      <TableCell className="py-3">
                        <p className="max-w-[190px] truncate font-mono text-xs text-muted-foreground">
                          {t.provider_payment_id || t.provider_order_id || '—'}
                        </p>
                      </TableCell>
                      <TableCell className="py-3 pr-4 text-right">
                        <Button variant="ghost" size="sm" className="h-8 gap-1.5" onClick={() => openDetail(t.id)}>
                          <Info className="h-3.5 w-3.5" /> View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>

        {!loading && data.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
            <span>Showing {offset + 1}–{Math.min(offset + PAGE_SIZE, data.total)} of {data.total}</span>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" className="h-7 gap-1" disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </Button>
              <span className="px-2">Page {page} of {pages}</span>
              <Button variant="outline" size="sm" className="h-7 gap-1" disabled={offset + PAGE_SIZE >= data.total}
                onClick={() => setOffset(offset + PAGE_SIZE)}>
                Next <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* ---------- Detail ---------- */}
      <Dialog open={Boolean(active)} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          {active && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  {formatINR(active.transaction.amount_inr)}
                  <StatusPill status={active.transaction.status} />
                </DialogTitle>
                <DialogDescription>
                  {active.transaction.organization_name || 'Unattributed'} · {formatDateTime(active.transaction.occurred_at)}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Row label="Transaction" value={`#${active.transaction.id}`} />
                  <Row label="Type" value={active.transaction.kind} />
                  <Row label="Provider" value={active.transaction.provider} />
                  <Row label="Currency" value={active.transaction.currency} />
                  <Row label="Tax" value={active.transaction.tax_inr != null ? formatINR(active.transaction.tax_inr) : null} />
                  <Row label="Subscription" value={active.transaction.subscription_id ? `#${active.transaction.subscription_id}` : null} />
                </div>

                <Separator />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Row label="Order reference" value={active.transaction.provider_order_id} mono />
                  <Row label="Payment reference" value={active.transaction.provider_payment_id} mono />
                  <Row label="Refund reference" value={active.transaction.provider_refund_id} mono />
                </div>

                {active.transaction.failure_reason && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    {active.transaction.failure_reason}
                  </div>
                )}
                {active.transaction.reason && (
                  <Row label="Adjustment reason" value={active.transaction.reason} />
                )}

                {active.webhook_event && (
                  <>
                    <Separator />
                    <div>
                      <p className="mb-1.5 text-sm font-medium">Provider event</p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Row label="Event type" value={active.webhook_event.event_type} />
                        <Row label="Signature verified" value={active.webhook_event.signature_verified ? 'Yes' : 'No'} />
                        <Row label="Received" value={formatDateTime(active.webhook_event.received_at)} />
                        <Row label="Processed" value={active.webhook_event.processed_at ? formatDateTime(active.webhook_event.processed_at) : 'Pending'} />
                      </div>
                    </div>
                  </>
                )}

                {active.invoice ? (
                  <>
                    <Separator />
                    <Row label="Invoice" value={`${active.invoice.invoice_number} · ${formatINR(active.invoice.total_inr)}`} />
                    <Button variant="outline" size="sm" className="w-full gap-2"
                      disabled={busy} onClick={() => downloadInvoice(active.invoice.id)}>
                      <Download className="h-3.5 w-3.5" /> Download PDF
                    </Button>
                  </>
                ) : active.transaction?.status === 'captured' ? (
                  <>
                    <Separator />
                    <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      This payment was captured but has no invoice yet.
                    </p>
                    <Button variant="outline" size="sm" className="w-full gap-2"
                      disabled={busy || !can('invoice.issue')}
                      onClick={() => issueFor(active.transaction.id)}>
                      <FileText className="h-3.5 w-3.5" /> Issue invoice
                    </Button>
                  </>
                ) : (
                  <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {/* Abandoned and failed attempts are not money received, so they are
                        not invoiceable — say why rather than showing a dead button. */}
                    No invoice: only captured payments are invoiced.
                  </p>
                )}

                {/* Refunds live at the bottom of the detail, visually separated: it is the
                    one irreversible action on this screen and should not sit next to the
                    routine ones. */}
                {active.transaction?.kind === 'payment'
                  && ['captured', 'refunded'].includes(active.transaction?.status) && (
                  <>
                    <Separator />
                    {refundInfo && refundInfo.remaining > 0 ? (
                      <>
                        <Row label="Refundable"
                          value={`${formatINR(refundInfo.remaining)} of ${formatINR(refundInfo.amount)}`
                            + (refundInfo.refunded ? ` · ${formatINR(refundInfo.refunded)} already refunded` : '')} />
                        <Button variant="outline" size="sm"
                          className="w-full gap-2 border-red-200 text-red-700 hover:bg-red-50 hover:text-red-700"
                          disabled={busy || !can('billing.refund')}
                          onClick={() => { setRefundForm({ amount: String(refundInfo.remaining), reason: '' }); setRefunding(active); }}>
                          <Undo2 className="h-3.5 w-3.5" /> Refund
                        </Button>
                        {!can('billing.refund') && (
                          <p className="text-xs text-muted-foreground">
                            Your role cannot issue refunds.
                          </p>
                        )}
                      </>
                    ) : refundInfo ? (
                      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        Fully refunded — {formatINR(refundInfo.refunded)} returned.
                      </p>
                    ) : null}
                  </>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ---------- refund confirmation ---------- */}
      <Dialog open={Boolean(refunding)} onOpenChange={(o) => { if (!o) setRefunding(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Refund {refunding?.transaction?.organization_name}?</DialogTitle>
            <DialogDescription>
              {formatINR(refunding?.transaction?.amount_inr || 0)} paid on{' '}
              {refunding?.transaction?.occurred_at ? formatDate(refunding.transaction.occurred_at) : '—'}
              {refunding?.transaction?.provider_payment_id
                ? ` · ${refunding.transaction.provider_payment_id}` : ''}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* §22: the confirmation must state impact and reversibility, not just ask. */}
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50/60 p-3 text-xs text-red-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <span className="font-medium">This cannot be undone.</span> The money is sent
                back to the customer's original payment method through {refunding?.transaction?.provider || 'the provider'},
                and a credit note is issued against the invoice.
              </span>
            </div>

            <div className="space-y-1.5">
              <Label>Amount to refund</Label>
              <div className="flex gap-2">
                <Input type="number" value={refundForm.amount} min="1"
                  max={refundInfo?.remaining ?? undefined}
                  onChange={(e) => setRefundForm((f) => ({ ...f, amount: e.target.value }))} />
                <Button variant="outline" size="sm" className="shrink-0"
                  onClick={() => setRefundForm((f) => ({ ...f, amount: String(refundInfo?.remaining ?? '') }))}>
                  Full
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Up to {formatINR(refundInfo?.remaining || 0)} can be refunded.
                {Number(refundForm.amount) > 0 && Number(refundForm.amount) < (refundInfo?.remaining || 0)
                  && ' This is a partial refund — the rest stays collected.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>Reason</Label>
              <Input value={refundForm.reason} placeholder="Why is this being refunded?"
                onChange={(e) => setRefundForm((f) => ({ ...f, reason: e.target.value }))} />
              <p className="text-xs text-muted-foreground">
                Recorded on the ledger entry, the credit note and the audit log.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setRefunding(null)} disabled={busy}>Cancel</Button>
            <Button variant="destructive" onClick={runRefund}
              disabled={busy || !refundForm.reason.trim()
                || !(Number(refundForm.amount) > 0)
                || Number(refundForm.amount) > (refundInfo?.remaining || 0)}>
              {busy ? 'Refunding…' : `Refund ${formatINR(Number(refundForm.amount) || 0)}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Payments;
