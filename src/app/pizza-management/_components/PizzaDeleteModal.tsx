'use client';

import { DeleteConfirmModal } from '@/components/ui/delete-confirm-modal';
import type { PizzaDeleteTarget } from './types';

interface PizzaDeleteModalProps {
  target: PizzaDeleteTarget | null;
  isDeleting: boolean;
  errorMsg: string;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}

export function PizzaDeleteModal({
  target,
  isDeleting,
  errorMsg,
  onClose,
  onConfirm,
}: PizzaDeleteModalProps) {
  return (
    <DeleteConfirmModal
      isOpen={!!target}
      onClose={onClose}
      onConfirm={onConfirm}
      isLoading={isDeleting}
      errorMsg={errorMsg}
      title={`Delete Pizza ${target?.type ? target.type.charAt(0).toUpperCase() + target.type.slice(1) : ''}?`}
      description={
        target ? (
          <>
            Are you sure you want to delete this {target.type}
            {target.name ? (
              <>
                {' '}
                (<strong className="text-slate-200">{target.name}</strong>)
              </>
            ) : (
              ''
            )}
            ? This action cannot be undone.
          </>
        ) : undefined
      }
      confirmText="Delete"
    />
  );
}
