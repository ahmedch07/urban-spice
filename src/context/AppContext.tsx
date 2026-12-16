'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { toast } from '@/components/ui/sonner';
import { api, ApiError } from '@/lib/api-client';
import type {
  CategoryItem,
  ProductItem,
  PizzaConfig,
  RestaurantTableItem,
  RiderItem,
  CustomerItem,
  EmployeeRecord,
  InventoryItemRecord,
  OrderRecord,
} from '@/lib/types';
import { isStaffRoute } from '@/lib/staff-routes';
import { defaultSettings, type StoreSettings, type UserSession } from './app-types';
import { useOrderFeed } from './useOrderFeed';
import { useRemoteData } from './useRemoteData';

export type { StoreSettings, UserSession } from './app-types';

interface AppContextType {
  currentUser: UserSession | null;
  storeSettings: StoreSettings;
  categories: CategoryItem[];
  products: ProductItem[];
  pizzaConfig: PizzaConfig | null;
  tables: RestaurantTableItem[];
  riders: RiderItem[];
  customers: CustomerItem[];
  employees: EmployeeRecord[];
  inventoryItems: InventoryItemRecord[];
  orders: OrderRecord[];
  isGlobalLoading: boolean;
  refreshUser: () => Promise<UserSession | null>;
  refreshSettings: () => Promise<void>;
  refreshCategories: () => Promise<void>;
  refreshProducts: () => Promise<void>;
  refreshPizzaConfig: () => Promise<void>;
  refreshTables: () => Promise<void>;
  refreshRiders: () => Promise<void>;
  refreshCustomers: () => Promise<void>;
  refreshEmployees: () => Promise<void>;
  refreshInventory: () => Promise<void>;
  refreshOrders: () => Promise<void>;
  refreshAll: () => Promise<void>;
  setOrders: React.Dispatch<React.SetStateAction<OrderRecord[]>>;
  setProducts: React.Dispatch<React.SetStateAction<ProductItem[]>>;
  setTables: React.Dispatch<React.SetStateAction<RestaurantTableItem[]>>;
  setRiders: React.Dispatch<React.SetStateAction<RiderItem[]>>;
  setCustomers: React.Dispatch<React.SetStateAction<CustomerItem[]>>;
  setEmployees: React.Dispatch<React.SetStateAction<EmployeeRecord[]>>;
  setInventoryItems: React.Dispatch<React.SetStateAction<InventoryItemRecord[]>>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// What each endpoint's JSON holds. Module-level so the loaders stay stable.
const NO_STORE: RequestInit = { cache: 'no-store' };
const pickCategories = (d: Record<string, unknown>) => d.categories as CategoryItem[] | undefined;
const pickProducts = (d: Record<string, unknown>) => d.products as ProductItem[] | undefined;
const pickTables = (d: Record<string, unknown>) => d.tables as RestaurantTableItem[] | undefined;
const pickRiders = (d: Record<string, unknown>) => d.riders as RiderItem[] | undefined;
const pickCustomers = (d: Record<string, unknown>) => d.customers as CustomerItem[] | undefined;
const pickEmployees = (d: Record<string, unknown>) => d.employees as EmployeeRecord[] | undefined;
const pickInventory = (d: Record<string, unknown>) => d.items as InventoryItemRecord[] | undefined;

export function AppProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const onStaffRoute = isStaffRoute(pathname);

  // Start empty on both server and client so hydration matches; the session
  // and settings are fetched right after mount on staff routes.
  const [currentUser, setCurrentUser] = useState<UserSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(defaultSettings);
  const [pizzaConfig, setPizzaConfig] = useState<PizzaConfig | null>(null);
  const [isGlobalLoading, setIsGlobalLoading] = useState<boolean>(true);

  const [categories, refreshCategories] = useRemoteData<CategoryItem[]>(
    '/api/pos/categories',
    [],
    pickCategories,
  );
  const [products, refreshProducts, setProducts] = useRemoteData<ProductItem[]>(
    '/api/pos/products',
    [],
    pickProducts,
    NO_STORE,
  );
  const [tables, refreshTables, setTables] = useRemoteData<RestaurantTableItem[]>(
    '/api/tables',
    [],
    pickTables,
    NO_STORE,
  );
  const [riders, refreshRiders, setRiders] = useRemoteData<RiderItem[]>(
    '/api/riders',
    [],
    pickRiders,
    NO_STORE,
  );
  const [customers, refreshCustomers, setCustomers] = useRemoteData<CustomerItem[]>(
    '/api/pos/customers',
    [],
    pickCustomers,
  );
  const [employees, refreshEmployees, setEmployees] = useRemoteData<EmployeeRecord[]>(
    '/api/employees',
    [],
    pickEmployees,
  );
  const [inventoryItems, refreshInventory, setInventoryItems] = useRemoteData<
    InventoryItemRecord[]
  >('/api/inventory', [], pickInventory);

  // Orders poll only for a verified staff user on a staff page.
  const { orders, setOrders, refreshOrders } = useOrderFeed({
    pathname,
    enabled: authChecked && !!currentUser && onStaffRoute,
  });

  const refreshUser = useCallback(async (): Promise<UserSession | null> => {
    try {
      const data = await api.get<{ user?: UserSession | null }>('/api/auth/me', {
        cache: 'no-store',
      });
      const user = data.user ?? null;
      setCurrentUser(user);
      return user;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setCurrentUser(null);
        return null;
      }
      toast.error('Could not check your sign-in. Check the connection and refresh.', {
        id: 'load-session',
      });
      return null;
    }
  }, []);

  // Settings merge into the defaults, so a missing key keeps its default.
  const refreshSettings = useCallback(async () => {
    try {
      const data = await api.get<{ settings?: StoreSettings }>('/api/settings', {
        cache: 'no-store',
      });
      if (data.settings) setStoreSettings((prev) => ({ ...prev, ...data.settings }));
    } catch {
      toast.error('Could not load store settings.', { id: 'load-settings' });
    }
  }, []);

  const refreshPizzaConfig = useCallback(async () => {
    try {
      // One request instead of four; `all=1` keeps inactive items for the management screen.
      const data = await api.get<Partial<PizzaConfig>>('/api/pos/pizza-config?all=1');
      setPizzaConfig({
        flavors: data.flavors || [],
        sizes: data.sizes || [],
        crusts: data.crusts || [],
        toppings: data.toppings || [],
      });
    } catch {
      toast.error('Could not load the pizza menu.', { id: 'load-pizza-config' });
    }
  }, []);

  // Preload everything a staff page needs.
  const refreshAll = useCallback(async () => {
    setIsGlobalLoading(true);
    const user = await refreshUser();
    setAuthChecked(true);

    // Public data (customer menu + POS share these)
    const tasks: Promise<unknown>[] = [
      refreshSettings(),
      refreshCategories(),
      refreshProducts(),
      refreshPizzaConfig(),
    ];

    // Staff-only data: skip entirely when nobody is logged in (avoids 401/403 spam)
    if (user) {
      tasks.push(
        refreshTables(),
        refreshRiders(),
        refreshCustomers(),
        refreshInventory(),
        refreshOrders(),
      );
      if (user.role === 'ADMIN') tasks.push(refreshEmployees());
    }

    await Promise.allSettled(tasks);
    setIsGlobalLoading(false);
  }, [
    refreshUser,
    refreshSettings,
    refreshCategories,
    refreshProducts,
    refreshPizzaConfig,
    refreshTables,
    refreshRiders,
    refreshCustomers,
    refreshEmployees,
    refreshInventory,
    refreshOrders,
  ]);

  // Context data is only consumed by staff pages (POS, orders, kitchen...).
  // Public pages (landing, login, 404) load nothing from here. The ref keeps
  // it to a single load per page visit, even under dev StrictMode re-runs.
  const hasLoadedRef = React.useRef(false);
  useEffect(() => {
    if (!onStaffRoute || hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    void refreshAll();
  }, [onStaffRoute, refreshAll]);

  return (
    <AppContext.Provider
      value={{
        currentUser,
        storeSettings,
        categories,
        products,
        pizzaConfig,
        tables,
        riders,
        customers,
        employees,
        inventoryItems,
        orders,
        isGlobalLoading,
        refreshUser,
        refreshSettings,
        refreshCategories,
        refreshProducts,
        refreshPizzaConfig,
        refreshTables,
        refreshRiders,
        refreshCustomers,
        refreshEmployees,
        refreshInventory,
        refreshOrders,
        refreshAll,
        setOrders,
        setProducts,
        setTables,
        setRiders,
        setCustomers,
        setEmployees,
        setInventoryItems,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
