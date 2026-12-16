'use client';

import { useCallback, useState } from 'react';
import type { PizzaDeleteTarget } from './types';
import { api } from '@/lib/api-client';
import { errorMessage } from '@/lib/types';

const DELETE_ENDPOINTS: Record<PizzaDeleteTarget['type'], string> = {
  flavor: '/api/pizza-management/flavors',
  size: '/api/pizza-management/sizes',
  crust: '/api/pizza-management/crusts',
  topping: '/api/pizza-management/toppings',
};

/** Delete-confirmation state + DELETE request for any pizza config entity. */
export function usePizzaDelete(onDeleted: () => void | Promise<void>) {
  const [deleteTarget, setDeleteTarget] = useState<PizzaDeleteTarget | null>(null);
  const [deleteErrorMsg, setDeleteErrorMsg] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const openDelete = useCallback((target: PizzaDeleteTarget) => {
    setDeleteErrorMsg('');
    setDeleteTarget(target);
  }, []);

  const closeDelete = useCallback(() => setDeleteTarget(null), []);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteErrorMsg('');
    try {
      const endpoint = `${DELETE_ENDPOINTS[deleteTarget.type]}?id=${deleteTarget.id}`;
      await api.delete(endpoint, { errorMessage: `Failed to delete ${deleteTarget.type}` });
      setDeleteTarget(null);
      onDeleted();
    } catch (error) {
      setDeleteErrorMsg(errorMessage(error, `Failed to delete ${deleteTarget.type}`));
    } finally {
      setIsDeleting(false);
    }
  };

  return { deleteTarget, deleteErrorMsg, isDeleting, openDelete, closeDelete, confirmDelete };
}
