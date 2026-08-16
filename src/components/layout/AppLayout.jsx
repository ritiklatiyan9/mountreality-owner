import { useEffect, useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Menu, LogOut, RefreshCw } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import SidebarContent, { Sidebar } from './Sidebar';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { initials } from '@/lib/format';
import GlobalSearch from '@/components/GlobalSearch';

const PAGE_TITLES = {
  '/': 'Dashboard',
  '/companies': 'Companies',
  '/register': 'Register Company',
  '/kyc': 'Onboarding & KYC',
  '/analytics': 'Analytics',
  '/audit': 'Audit Logs',
  '/team': 'Owner Team',
  '/billing': 'Subscriptions & Billing',
  '/plans': 'Plans & Pricing',
  '/payments': 'Payments & Invoices',
  '/usage': 'Usage & Entitlements',
  '/support': 'Support & Tickets',
  '/security': 'Security & Sessions',
  '/settings': 'Platform Settings',
  '/integrations': 'Integrations & Webhooks',
  '/announcements': 'Announcements',
  '/templates': 'Notification Templates',
  '/flags': 'Feature Flags',
  '/data': 'Data & Backups',
  '/health': 'System Health',
  '/reports': 'Analytics & Reports',
  '/document-imprest': 'Document Imprest',
};

const pageTitle = (pathname) => {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  if (pathname.startsWith('/companies/')) return 'Company Detail';
  return 'Owner Panel';
};

const SIDEBAR_STORAGE_KEY = 'owner-sidebar-width';
const SIDEBAR_DEFAULT_WIDTH = 256;
const SIDEBAR_MIN_WIDTH = 96;
const SIDEBAR_MAX_WIDTH = 520;

const clampWidth = (value) => Math.min(Math.max(value, SIDEBAR_MIN_WIDTH), SIDEBAR_MAX_WIDTH);

const loadSidebarWidth = () => {
  if (typeof window === 'undefined') return SIDEBAR_DEFAULT_WIDTH;
  const raw = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
  // Number(null) and Number('') are 0 — both finite — so an unset key would otherwise
  // clamp to SIDEBAR_MIN_WIDTH and collapse the sidebar to icons on a first visit.
  if (raw === null || raw.trim() === '') return SIDEBAR_DEFAULT_WIDTH;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? clampWidth(parsed) : SIDEBAR_DEFAULT_WIDTH;
};

/** Broadcast a global refresh request; pages that care listen for it. */
export const REFRESH_EVENT = 'owner-panel-refresh';
const triggerRefresh = () => window.dispatchEvent(new Event(REFRESH_EVENT));

const AppLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(loadSidebarWidth);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarWidth));
    }
  }, [sidebarWidth]);

  const handleSidebarResize = (width) => {
    setSidebarWidth(clampWidth(width));
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar width={sidebarWidth} onResize={handleSidebarResize} />

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 p-0">
          <SidebarContent onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border/70 bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)}>
              <Menu className="h-5 w-5" />
            </Button>
            <h1 className="text-base font-semibold tracking-tight sm:text-lg">{pageTitle(location.pathname)}</h1>
          </div>

          <div className="flex items-center gap-2">
            <GlobalSearch />
            <Button variant="outline" size="sm" onClick={triggerRefresh} title="Refresh data">
              <RefreshCw className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary hover:bg-primary/15 transition-colors">
                  {initials(user?.name || user?.email)}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <p className="text-sm font-medium">{user?.name || 'Platform Owner'}</p>
                  <p className="text-xs font-normal text-muted-foreground">{user?.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
                  <LogOut className="h-4 w-4" /> Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

      <main className="flex-1 animate-route-fade-in p-4 sm:p-6">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
