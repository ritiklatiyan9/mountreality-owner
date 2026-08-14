import { NavLink } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { LayoutDashboard, Building2, UserPlus, BarChart3, Crown, FileText, Tag } from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/companies', label: 'Companies', icon: Building2 },
  { to: '/register', label: 'Register Company', icon: UserPlus },
  { to: '/plans', label: 'Plans', icon: Tag },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/document-imprest', label: 'Document Imprest', icon: FileText },
];

const NavItem = ({
  to,
  label,
  icon: Icon,
  end,
  onNavigate,
  compact = false,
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
    <Icon className="h-4 w-4 shrink-0" />
    <span className={cn('truncate', compact && 'sr-only')}>{label}</span>
  </NavLink>
);

/** Shared sidebar content — used inline on desktop and inside a Sheet on mobile. */
const SidebarContent = ({ onNavigate, width = 256 }) => {
  const compact = width <= 150;

  return (
  <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
    <div className="flex items-center gap-2.5 px-5 py-5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-blue-500 shadow-lg shadow-primary/30">
        <Crown className="h-5 w-5 text-white" />
      </div>
      <div className={cn('leading-tight', compact && 'sr-only')}>
        <p className="text-sm font-bold text-white">DGAccount</p>
        <p className="text-[11px] text-sidebar-muted">Owner Panel</p>
      </div>
    </div>

    <nav className="flex-1 space-y-1 px-3">
      {NAV.map((item) => (
        <NavItem key={item.to} {...item} compact={compact} onNavigate={onNavigate} />
      ))}
    </nav>

    <div className="border-t border-sidebar-border px-5 py-4">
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
