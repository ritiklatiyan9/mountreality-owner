import { NavLink } from 'react-router-dom';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LayoutDashboard, Building2, UserPlus, BarChart3, Crown, FileText, BadgeCheck, ScrollText, Users, CreditCard, Layers, ReceiptText, Gauge, LifeBuoy, ShieldAlert, SlidersHorizontal, Plug, Megaphone, MailCheck, Flag, Database, Activity, FileBarChart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { api } from '@/api/client';

/**
 * `permission` hides a destination the signed-in role cannot reach. This is a
 * tidiness measure only — every route is enforced server-side (spec §11).
 */
const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, permission: 'organisation.read' },
  { to: '/companies', label: 'Companies', icon: Building2, permission: 'organisation.read' },
  { to: '/register', label: 'Register Company', icon: UserPlus, permission: 'organisation.register' },
  { to: '/kyc', label: 'Onboarding & KYC', icon: BadgeCheck, permission: 'kyc.read' },
  { to: '/billing', label: 'Subscriptions & Billing', icon: CreditCard, permission: 'billing.read' },
  { to: '/plans', label: 'Plans & Pricing', icon: Layers, permission: 'plan.read' },
  { to: '/payments', label: 'Payments & Invoices', icon: ReceiptText, permission: 'invoice.read' },
  { to: '/usage', label: 'Usage & Entitlements', icon: Gauge, permission: 'usage.read' },
  { to: '/support', label: 'Support & Tickets', icon: LifeBuoy, permission: 'support.read' },
  { to: '/security', label: 'Security & Sessions', icon: ShieldAlert, permission: 'security.read' },
  { to: '/announcements', label: 'Announcements', icon: Megaphone, permission: 'notification.read' },
  { to: '/templates', label: 'Notification Templates', icon: MailCheck, permission: 'notification.read' },
  { to: '/integrations', label: 'Integrations & Webhooks', icon: Plug, permission: 'integration.read' },
  { to: '/flags', label: 'Feature Flags', icon: Flag, permission: 'feature_flag.read' },
  { to: '/health', label: 'System Health', icon: Activity, permission: 'system.read' },
  { to: '/data', label: 'Data & Backups', icon: Database, permission: 'data.export' },
  { to: '/settings', label: 'Platform Settings', icon: SlidersHorizontal, permission: 'settings.read' },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, permission: 'analytics.read' },
  { to: '/reports', label: 'Reports', icon: FileBarChart, permission: 'analytics.read' },
  { to: '/audit', label: 'Audit Logs', icon: ScrollText, permission: 'audit.read' },
  { to: '/team', label: 'Owner Team', icon: Users, permission: 'staff.read' },
  { to: '/document-imprest', label: 'Document Imprest', icon: FileText },
];

const NavItem = ({
  to,
  label,
  icon: Icon,
  end,
  onNavigate,
  compact = false,
  attention = 0,
}) => (
  <NavLink
    to={to}
    end={end}
    onClick={onNavigate}
    className={({ isActive }) =>
      cn(
        'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
        isActive
          ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-sm'
          : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground'
      )
    }
  >
    <span className="relative shrink-0">
      <Icon className="h-4 w-4" />
      {/* Collapsed to icons, the number has nowhere to sit — a dot still says
          "something here needs you", which is the whole job of the badge. */}
      {attention > 0 && compact && (
        <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-sidebar" />
      )}
    </span>
    <span className={cn('truncate', compact && 'sr-only')}>{label}</span>
    {attention > 0 && !compact && (
      <span
        className="ml-auto min-w-[20px] rounded-full bg-amber-400/90 px-1.5 py-0.5 text-center text-[11px] font-semibold tabular-nums text-amber-950"
        title={`${attention} item${attention === 1 ? '' : 's'} need attention`}
      >
        {attention > 99 ? '99+' : attention}
      </span>
    )}
  </NavLink>
);

/** Shared sidebar content — used inline on desktop and inside a Sheet on mobile. */
const SidebarContent = ({ onNavigate, width = 256 }) => {
  const compact = width <= 150;
  const { can, permissions } = useAuth();
  const [attention, setAttention] = useState({});

  // Counts of things that are wrong or due (spec §03). A failure here is swallowed on
  // purpose: badges are additive, and the sidebar must still render if the counts
  // cannot be fetched.
  const loadAttention = useCallback(async () => {
    try {
      setAttention(await api.get('/owner/attention'));
    } catch { /* absence of badges is not an error worth showing */ }
  }, []);

  // Polled slowly: the server caches for 60s, so asking more often would return the same
  // numbers at the cost of a request per tick.
  useEffect(() => {
    loadAttention();
    const timer = setInterval(loadAttention, 60_000);
    return () => clearInterval(timer);
  }, [loadAttention]);

  useRefreshSignal(loadAttention);

  // Before the permission list resolves, show everything rather than flashing an
  // empty sidebar; the server rejects anything the role may not reach anyway.
  const visible = permissions.length === 0
    ? NAV
    : NAV.filter((item) => !item.permission || can(item.permission));

  return (
  <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
    <div className="flex shrink-0 items-center gap-2.5 px-5 py-5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-violet-500 shadow-lg shadow-primary/30">
        <Crown className="h-5 w-5 text-white" />
      </div>
      <div className={cn('leading-tight', compact && 'sr-only')}>
        <p className="text-sm font-bold text-white">DGAccount</p>
        <p className="text-[11px] text-sidebar-muted">Owner Panel</p>
      </div>
    </div>

    {/* min-h-0 is what makes flex-1 able to SHRINK. Without it a flex child refuses to
        go below its content height, so 22 nav items (964px) overflowed a 700px sidebar,
        spilled out of the dark panel onto the page, and stretched the document tall
        enough to give every page a phantom scrollbar. */}
    <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-2 [scrollbar-width:thin]">
      {visible.map((item) => (
        <NavItem key={item.to} {...item} compact={compact} onNavigate={onNavigate}
          attention={attention[item.to] || 0} />
      ))}
    </nav>

    <div className="shrink-0 border-t border-sidebar-border px-5 py-4">
      <p className={cn('text-[11px] text-sidebar-muted', compact && 'sr-only')}>Platform administration</p>
      <p className={cn('text-[11px] text-sidebar-muted/70', compact && 'sr-only')}>v1.0</p>
    </div>
  </div>
  );
};

const SIDEBAR_MIN_WIDTH = 96;
const SIDEBAR_MAX_WIDTH = 520;
const SIDEBAR_COMPACT_WIDTH = 96;
const SIDEBAR_DEFAULT_WIDTH = 260;

const clampWidth = (value) => Math.min(Math.max(value, SIDEBAR_MIN_WIDTH), SIDEBAR_MAX_WIDTH);

export const Sidebar = ({ width = 256, onResize }) => {
  const widthRef = useRef(width);
  const onResizeRef = useRef(onResize);
  const dragRef = useRef({
    isDragging: false,
    startX: 0,
    startWidth: 0,
    pointerId: null,
    target: null,
  });

  useEffect(() => {
    widthRef.current = width;
    onResizeRef.current = onResize;
  }, [width, onResize]);

  useEffect(() => {
    const handlePointerMove = (event) => {
      if (!dragRef.current.isDragging) return;
      const clientX = event.clientX;
      if (typeof clientX !== 'number') return;
      const nextWidth = dragRef.current.startWidth + (clientX - dragRef.current.startX);
      onResizeRef.current?.(clampWidth(nextWidth));
    };

    const handlePointerUp = () => {
      if (!dragRef.current.isDragging) return;
      const { target, pointerId } = dragRef.current;
      if (target && pointerId != null && typeof target.releasePointerCapture === 'function') {
        try {
          target.releasePointerCapture(pointerId);
        } catch (_error) {
          // Ignore pointer-capture exceptions.
        }
      }
      dragRef.current = {
        isDragging: false,
        startX: 0,
        startWidth: 0,
        pointerId: null,
        target: null,
      };
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      dragRef.current = {
        isDragging: false,
        startX: 0,
        startWidth: 0,
        pointerId: null,
        target: null,
      };
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, []);

  const handlePointerDown = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    const clientX = event.clientX;
    if (typeof clientX !== 'number') return;

    event.preventDefault();

    dragRef.current = {
      isDragging: true,
      startX: clientX,
      startWidth: widthRef.current,
      pointerId: event.pointerId,
      target: event.currentTarget,
    };

    document.body.style.cursor = 'ew-resize';
    document.body.style.userSelect = 'none';

    if (typeof event.currentTarget.setPointerCapture === 'function' && event.pointerId != null) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const snapResize = () => {
    const nextWidth = widthRef.current <= SIDEBAR_COMPACT_WIDTH ? SIDEBAR_DEFAULT_WIDTH : SIDEBAR_COMPACT_WIDTH;
    onResizeRef.current?.(nextWidth);
  };

  return (
    <aside
      className="hidden lg:block lg:shrink-0 lg:border-r lg:border-sidebar-border"
      style={{ width: `${width}px` }}
    >
      <div className="relative sticky top-0 h-screen">
        <SidebarContent width={width} />
        <button
          type="button"
          aria-label="Resize sidebar"
          onDoubleClick={snapResize}
          onMouseDown={handlePointerDown}
          onPointerDown={handlePointerDown}
          title="Drag to resize, double-click to collapse/expand"
          className={cn(
            'group absolute right-[-6px] top-0 z-20 h-full w-6 cursor-ew-resize',
            'border-l border-sidebar-border/20 bg-gradient-to-b from-transparent via-sidebar-border/30 to-transparent',
            'transition-colors outline-none touch-none hover:border-sidebar-border/60 hover:bg-sidebar-border/30'
          )}
        >
          <span className="pointer-events-none absolute left-1/2 top-1/2 flex h-8 w-3 -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-0.5 rounded-full border border-sidebar-border/30 bg-sidebar/80">
            <span className="h-3 w-1 rounded-full bg-sidebar-muted" />
            <span className="h-3 w-1 rounded-full bg-sidebar-muted" />
          </span>
        </button>
      </div>
    </aside>
  );
};

export default SidebarContent;
