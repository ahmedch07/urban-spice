'use client';

import { ChevronsUpDown, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ROLE_BADGE } from './nav-config';

interface UserMenuProps {
  name: string;
  email: string;
  role: string;
  isCollapsed: boolean;
  onLogout: () => void;
}

/** The signed-in staff member at the foot of the sidebar, with Log out. */
export function UserMenu({ name, email, role, isCollapsed, onLogout }: UserMenuProps) {
  return (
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
          <p className="truncate text-sm font-semibold text-slate-100">{name || 'Staff User'}</p>
          {email && <p className="truncate text-xs text-slate-400">{email}</p>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={onLogout}
          className="text-red-400 focus:bg-red-500/10 focus:text-red-300"
        >
          <LogOut />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
