import {
  BarChart3,
  Boxes,
  Package,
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
import type { StaffRole } from '@/lib/types';

/* Staff navigation: which pages each role sees in the sidebar. */

export type NavItem = { name: string; href: string; icon: LucideIcon; roles: StaffRole[] };
export type NavGroup = { label: string; items: NavItem[] };

const ALL: StaffRole[] = ['ADMIN', 'MANAGER', 'CASHIER'];
const MANAGEMENT: StaffRole[] = ['ADMIN', 'MANAGER'];

export const NAV_GROUPS: NavGroup[] = [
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

export const ROLE_BADGE: Record<string, string> = {
  ADMIN: 'bg-red-500/15 text-red-400 ring-red-500/30',
  MANAGER: 'bg-sky-500/15 text-sky-400 ring-sky-500/30',
  CASHIER: 'bg-emerald-500/15 text-emerald-400 ring-emerald-500/30',
};

/** The groups a role may see, without the ones left empty. */
export function navGroupsFor(role: string): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(role as StaffRole)),
  })).filter((group) => group.items.length > 0);
}
