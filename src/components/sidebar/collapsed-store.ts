/* Whether the desktop sidebar is collapsed: kept in localStorage and read
   through useSyncExternalStore, so the server render and hydration agree. */

const COLLAPSE_KEY = 'urban_spice_sidebar_collapsed';
const collapseListeners = new Set<() => void>();

export function subscribeCollapsed(listener: () => void) {
  collapseListeners.add(listener);
  return () => collapseListeners.delete(listener);
}
export function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
}
export function writeCollapsed(value: boolean) {
  try {
    localStorage.setItem(COLLAPSE_KEY, value ? '1' : '0');
  } catch {
    // Private mode / storage disabled: the toggle still works for this render.
  }
  collapseListeners.forEach((listener) => listener());
}
