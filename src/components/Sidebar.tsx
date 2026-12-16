'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { TooltipProvider } from '@/components/ui/tooltip';
import { navGroupsFor } from './sidebar/nav-config';
import { readCollapsed, subscribeCollapsed, writeCollapsed } from './sidebar/collapsed-store';
import { NavLink } from './sidebar/NavLink';
import { UserMenu } from './sidebar/UserMenu';
import { LogoutDialog } from './sidebar/LogoutDialog';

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

  const groups = navGroupsFor(role);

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
          <UserMenu
            name={name}
            email={email}
            role={role}
            isCollapsed={isCollapsed}
            onLogout={() => setIsLogoutOpen(true)}
          />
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
      <LogoutDialog open={isLogoutOpen} onOpenChange={setIsLogoutOpen} />
    </TooltipProvider>
  );
}
