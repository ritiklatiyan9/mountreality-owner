import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, Building2, User, MapPin, LifeBuoy, ReceiptText, CreditCard,
  Activity, ScrollText, Loader2, CornerDownLeft,
} from 'lucide-react';
import { api } from '@/api/client';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const TYPE_ICON = {
  organization: Building2,
  user: User,
  site: MapPin,
  ticket: LifeBuoy,
  invoice: ReceiptText,
  payment: CreditCard,
  incident: Activity,
  audit: ScrollText,
};

const STATUS_TONE = {
  active: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  disabled: 'border-red-200 bg-red-50 text-red-700',
  denied: 'border-red-200 bg-red-50 text-red-700',
  failure: 'border-red-200 bg-red-50 text-red-700',
  locked: 'border-amber-200 bg-amber-50 text-amber-700',
};

/**
 * Global search (spec §22) — one field that reaches every entity type.
 * §24: an organisation must be reachable in under three interactions from any page,
 * so this lives in the header and opens on Ctrl/Cmd-K from anywhere.
 */
const GlobalSearch = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const requestRef = useRef(0);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const search = useCallback(async (q) => {
    if (q.trim().length < 2) { setResults([]); return; }
    // Out-of-order responses would otherwise overwrite newer results.
    const id = ++requestRef.current;
    setLoading(true);
    try {
      const d = await api.get(`/owner/search?q=${encodeURIComponent(q.trim())}`);
      if (id === requestRef.current) { setResults(d.results || []); setActive(0); }
    } catch {
      if (id === requestRef.current) setResults([]);
    } finally {
      if (id === requestRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => search(query), 220);
    return () => clearTimeout(t);
  }, [query, search]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
    else { setQuery(''); setResults([]); setActive(0); }
  }, [open]);

  const go = (r) => {
    setOpen(false);
    navigate(r.route);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, results.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    if (e.key === 'Enter' && results[active]) { e.preventDefault(); go(results[active]); }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent"
      >
        <Search className="h-4 w-4" />
        <span className="hidden sm:inline">Search…</span>
        <kbd className="ml-2 hidden rounded border bg-muted px-1.5 py-0.5 text-[10px] font-medium sm:inline">Ctrl K</kbd>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-[12%] max-h-[70vh] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-2xl">
          <DialogTitle className="sr-only">Search the platform</DialogTitle>

          <div className="flex items-center gap-2 border-b px-4">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <Input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Organisations, users, sites, tickets, payments, audit events…"
              className="h-12 border-0 px-0 shadow-none focus-visible:ring-0"
            />
            {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />}
          </div>

          <div className="max-h-[52vh] overflow-y-auto">
            {query.trim().length < 2 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                Type at least two characters.
              </p>
            ) : results.length === 0 && !loading ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                Nothing matches “{query.trim()}”.
              </p>
            ) : (
              <div className="p-2">
                {results.map((r, i) => {
                  const Icon = TYPE_ICON[r.type] || Search;
                  return (
                    <button
                      key={`${r.type}-${r.id}`}
                      type="button"
                      onMouseEnter={() => setActive(i)}
                      onClick={() => go(r)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors',
                        i === active ? 'bg-accent' : 'hover:bg-accent/60'
                      )}
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-medium">{r.title}</p>
                          <Badge variant="outline" className="shrink-0 text-[10px]">{r.type_label}</Badge>
                          {r.status && (
                            <Badge variant="outline" className={cn('shrink-0 text-[10px]', STATUS_TONE[r.status])}>
                              {r.status}
                            </Badge>
                          )}
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {/* Join only the parts that exist — a site with no city left a
                              leading orphan separator when the subtitle came back empty. */}
                          {[
                            r.subtitle,
                            r.organization,
                            r.last_activity && formatDateTime(r.last_activity),
                          ].filter((p) => p && String(p).trim()).join(' · ')}
                        </p>
                      </div>
                      {i === active && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {results.length > 0 && (
            <div className="border-t bg-muted/30 px-4 py-2 text-[11px] text-muted-foreground">
              {results.length} result{results.length === 1 ? '' : 's'} · ↑↓ to move · Enter to open
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default GlobalSearch;
