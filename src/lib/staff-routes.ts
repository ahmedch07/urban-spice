/** Staff screens: the only pages that load (and poll) the staff app data. */
export function isStaffRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  if (pathname === '/') return false;
  const staffRoutes = [
    '/pos',
    '/orders',
    '/kitchen',
    '/dashboard',
    '/admin',
    '/cashier',
    '/reports',
    '/products',
    '/inventory',
    '/riders',
    '/customers',
    '/pizza-management',
    '/settings',
  ];
  return staffRoutes.some((route) => pathname.startsWith(route));
}
