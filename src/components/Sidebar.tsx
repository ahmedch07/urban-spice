'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Boxes,
  ChevronsUpDown,
  LogOut,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Pizza,
  Receipt,
  Settings,
  ShoppingBag,
  Truck,
  UserCheck,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';
import type { StaffRole } from '@/lib/types';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

/* ------------------------------------------------------------------ */
/* Navigation config                                                   */
/* ------------------------------------------------------------------ */

type NavItem = { name: string; href: string; icon: LucideIcon; roles: StaffRole[] };
type NavGroup = { label: string; items: NavItem[] };

const ALL: StaffRole[] = ['ADMIN', 'MANAGER', 'CASHIER'];
const MANAGEMENT: StaffRole[] = ['ADMIN', 'MANAGER'];

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Operations',
    items: [
      { name: 'POS / New Order', href: '/pos', icon: ShoppingBag, roles: ALL },
      { name: 'Orders & Sales', href: '/orders', icon: Receipt, roles: ALL },
      { name: 'Kitchen Display', href: '/kitchen', icon: UtensilsCrossed, roles: ALL },
      { name: 'Delivery Riders', href: '/riders', icon: Truck, roles: ALL },
      { name: 'Customers', href: '/customers', icon: Users, roles: ALL },
    ],
  },
  {
    label: 'Menu & Stock',
    items: [
      { name: 'Products Catalog', href: '/products', icon: Package, roles: MANAGEMENT },
      { name: 'Pizza Config', href: '/pizza-management', icon: Pizza, roles: MANAGEMENT },
      { name: 'Inventory Stock', href: '/inventory', icon: Boxes, roles: MANAGEMENT },
    ],
  },
  {
    label: 'Management',
    items: [
      { name: 'Sales Reports', href: '/reports', icon: BarChart3, roles: MANAGEMENT },
      { name: 'Employees', href: '/employees', icon: UserCheck, roles: ['ADMIN'] },
      { name: 'Store Settings', href: '/settings', icon: Settings, roles: ['ADMIN'] },
    ],
  },
];

const ROLE_BADGE: Record<string, string> = {
  ADMIN: 'bg-red-500/15 text-red-400 ring-red-500/30',
  MANAGER: 'bg-sky-500/15 text-sky-400 ring-sky-500/30',
  CASHIER: 'bg-emerald-500/15 text-emerald-400 ring-emerald-500/30',
};

/* ------------------------------------------------------------------ */
/* Collapsed state, persisted in localStorage without hydration issues */
/* ------------------------------------------------------------------ */

const COLLAPSE_KEY = 'urban_spice_sidebar_collapsed';
const collapseListeners = new Set<() => void>();

function subscribeCollapsed(listener: () => void) {
  collapseListeners.add(listener);
  return () => collapseListeners.delete(listener);
}
function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
}
function writeCollapsed(value: boolean) {
  try {
    localStorage.setItem(COLLAPSE_KEY, value ? '1' : '0');
  } catch {
    // Private mode / storage disabled: the toggle still works for this render.
  }
  collapseListeners.forEach((listener) => listener());
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

interface SidebarProps {
  /** Kept for backwards compatibility with pages; the context user is authoritative. */
  userRole?: string;
  userName?: string;
  userEmail?: string;
}

export default function Sidebar({
  userRole: propRole,
  userName: propName,
  userEmail: propEmail,
}: SidebarProps) {
  const pathname = usePathname();
  const { currentUser } = useApp();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);

  // Pages open the mobile drawer by dispatching a `toggle-sidebar` window event.
  useEffect(() => {
    const handleToggle = () => setIsMobileOpen((prev) => !prev);
    window.addEventListener('toggle-sidebar', handleToggle);
    return () => window.removeEventListener('toggle-sidebar', handleToggle);
  }, []);

  const role = (currentUser?.role || propRole || '').toUpperCase();
  const name = currentUser?.name || propName || '';
  const email = currentUser?.email || propEmail || '';
  const isReady = Boolean(role);

  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(role as StaffRole)),
  })).filter((group) => group.items.length > 0);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (error) {
      console.error('Logout request failed', error);
      toast.error('Failed to log out cleanly');
    } finally {
      // Full reload on purpose: clears all in-memory staff data from AppContext.
      window.location.replace(new URL('/login', window.location.origin));
    }
  };

  const renderPanel = (isCollapsed: boolean, onNavigate?: () => void) => (
    <div className="flex h-full w-full flex-col bg-sidebar text-sidebar-foreground select-none">
      {/* Brand */}
      <div
        className={cn(
          'flex h-16 shrink-0 items-center gap-3 border-b border-sidebar-border',
          isCollapsed ? 'justify-center px-2' : 'px-4',
        )}
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-900 ring-1 ring-amber-500/40 shadow-lg shadow-amber-500/10">
          <img src="/logo.png" alt="Urban Spice" className="h-full w-full object-cover" />
        </div>
        {!isCollapsed && (
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold leading-none tracking-tight text-slate-50">
              Urban Spice
            </p>
            <p className="mt-1 truncate text-[11px] font-medium text-amber-500/90">
              Pizza &amp; Restaurant POS
            </p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav
        aria-label="Main navigation"
        className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4"
      >
        {!isReady ? (
          <div className="space-y-2" aria-hidden>
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton
                key={i}
                className={cn('h-9 rounded-lg bg-slate-800/60', isCollapsed ? 'w-10' : 'w-full')}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-6">
            {groups.map((group) => (
              <div key={group.label}>
                {isCollapsed ? (
                  <div className="mx-auto mb-2 h-px w-6 bg-sidebar-border" />
                ) : (
                  <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    {group.label}
                  </p>
                )}
                <ul className="space-y-1">
                  {group.items.map((item) => (
                    <li key={item.href}>
                      <NavLink
                        item={item}
                        isActive={pathname === item.href || pathname.startsWith(`${item.href}/`)}
                        collapsed={isCollapsed}
                        onNavigate={onNavigate}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </nav>

      {/* User menu */}
      <div className="shrink-0 border-t border-sidebar-border p-3">
        {!isReady ? (
          <div className="flex items-center gap-3 p-1.5">
            <Skeleton className="h-9 w-9 rounded-full bg-slate-800/60" />
            {!isCollapsed && <Skeleton className="h-4 flex-1 bg-slate-800/60" />}
          </div>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger
              className={cn(
                'flex w-full items-center gap-3 rounded-xl p-1.5 text-left outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                isCollapsed && 'justify-center',
              )}
            >
              <Avatar className="h-9 w-9 ring-1 ring-slate-700">
                <AvatarFallback className="bg-slate-800 text-xs font-bold text-amber-400">
                  {(name || 'US').substring(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              {!isCollapsed && (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-100">
                      {name || 'Staff User'}
                    </p>
                    <span
                      className={cn(
                        'mt-0.5 inline-block rounded px-1.5 py-px text-[9px] font-bold uppercase tracking-wider ring-1',
                        ROLE_BADGE[role] ?? ROLE_BADGE.CASHIER,
                      )}
                    >
                      {role}
                    </span>
                  </div>
                  <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-500" />
                </>
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side={isCollapsed ? 'right' : 'top'}
              align={isCollapsed ? 'end' : 'start'}
              className="w-56"
            >
              <DropdownMenuLabel className="font-normal">
                <p className="truncate text-sm font-semibold text-slate-100">
                  {name || 'Staff User'}
                </p>
                {email && <p className="truncate text-xs text-slate-400">{email}</p>}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => setIsLogoutOpen(true)}
                className="text-red-400 focus:bg-red-500/10 focus:text-red-300"
              >
                <LogOut />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );

  return (
    <TooltipProvider delayDuration={0}>
      {/* Desktop */}
      <aside
        className={cn(
          'group/sidebar sticky top-0 z-40 hidden h-screen shrink-0 border-r border-sidebar-border transition-[width] duration-200 ease-out lg:flex',
          collapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        {renderPanel(collapsed)}
        <button
          type="button"
          onClick={() => writeCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3 top-5 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-sidebar-border bg-slate-900 text-slate-400 opacity-0 shadow-md transition-[opacity,background-color,color,border-color] hover:border-amber-400 hover:bg-amber-500 hover:text-slate-950 focus-visible:opacity-100 group-hover/sidebar:opacity-100"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-3.5 w-3.5" />
          ) : (
            <PanelLeftClose className="h-3.5 w-3.5" />
          )}
        </button>
      </aside>

      {/* Mobile drawer */}
      <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
        <SheetContent side="left" className="w-72 border-sidebar-border p-0 lg:hidden">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Urban Spice staff navigation</SheetDescription>
          {renderPanel(false, () => setIsMobileOpen(false))}
        </SheetContent>
      </Sheet>

      {/* Logout confirmation */}
      <AlertDialog open={isLogoutOpen} onOpenChange={setIsLogoutOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out of Urban Spice?</AlertDialogTitle>
            <AlertDialogDescription>
              You will need to sign in again to access the POS and administration.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoggingOut}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isLoggingOut}
              onClick={(event) => {
                event.preventDefault();
                void handleLogout();
              }}
              className="bg-red-500 text-white shadow-red-500/20 hover:bg-red-400"
            >
              {isLoggingOut ? 'Logging out…' : 'Log out'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  );
}

function NavLink({
  item,
  isActive,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  isActive: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'group relative flex h-9 items-center gap-3 rounded-lg text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
        collapsed ? 'w-10 justify-center mx-auto' : 'px-3',
        isActive
          ? 'bg-amber-500/10 text-amber-400'
          : 'text-slate-400 hover:bg-sidebar-accent hover:text-slate-100',
      )}
    >
      {isActive && (
        <span
          aria-hidden
          className="absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-amber-500"
        />
      )}
      <Icon
        className={cn(
          'h-[18px] w-[18px] shrink-0',
          isActive ? 'text-amber-400' : 'text-slate-500 group-hover:text-amber-400',
        )}
      />
      {!collapsed && <span className="truncate">{item.name}</span>}
    </Link>
  );

  if (!collapsed) return link;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.name}</TooltipContent>
    </Tooltip>
  );
}
