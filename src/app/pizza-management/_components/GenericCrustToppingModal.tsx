'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { X, AlertCircle } from 'lucide-react';
import type { CrustItem, ToppingItem } from '@/lib/types';
import type { GenericItemType } from './types';

const genericItemSchema = z.object({
  name: z.string().min(1, 'Item name is required'),
  additionalPrice: z.coerce.number().min(0, 'Price must be non-negative'),
  stock: z.coerce.number().optional().default(100),
  active: z.boolean().default(true),
});

type GenericItemFormInput = z.input<typeof genericItemSchema>;
type GenericItemFormValues = z.output<typeof genericItemSchema>;

interface GenericCrustToppingModalProps {
  type: GenericItemType;
  item: CrustItem | ToppingItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function GenericCrustToppingModal({
  type,
  item,
  onClose,
  onSuccess,
}: GenericCrustToppingModalProps) {
  const [genericError, setGenericError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<GenericItemFormInput, unknown, GenericItemFormValues>({
    resolver: zodResolver(genericItemSchema),
    defaultValues: {
      name: item?.name || '',
      additionalPrice: item?.additionalPrice ?? 0,
      stock: (item && 'stock' in item ? item.stock : undefined) ?? 500,
    },
  });

  const onSave = async (values: GenericItemFormValues) => {
    setGenericError('');
    try {
      const endpoint =
        type === 'crust' ? '/api/pizza-management/crusts' : '/api/pizza-management/toppings';
      const payload = {
        name: values.name,
        additionalPrice: values.additionalPrice,
        ...(type === 'topping' ? { stock: values.stock } : {}),
      };

      let res;
      if (item) {
        res = await fetch(endpoint, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: item.id, ...payload }),
        });
      } else {
        res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        setGenericError(data.error || `Failed to save ${type}`);
        return;
      }
      onSuccess();
    } catch (error) {
      console.error(`Failed to save ${type}`, error);
      setGenericError(`Network error saving ${type}`);
    }
  };

  const onInvalid = () => {
    setGenericError(`Please enter a valid ${type} name and price`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <h3 className="text-base font-bold text-slate-100 capitalize">
            {item ? 'Edit' : 'Add'} {type}
          </h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {genericError && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs p-3 rounded-xl flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{genericError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSave, onInvalid)} className="space-y-3" noValidate>
          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">Name *</label>
            <Input type="text" {...register('name')} error={!!errors.name} />
            {errors.name?.message && (
              <p className="text-[11px] text-red-400 mt-1 font-medium">
                {String(errors.name.message)}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">
              Additional Price (Rs.)
            </label>
            <Input
              type="number"
              step="0.01"
              {...register('additionalPrice')}
              className="font-mono"
            />
          </div>

          {type === 'topping' && (
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">
                Stock Quantity
              </label>
              <Input type="number" {...register('stock')} className="font-mono" />
            </div>
          )}

          <div className="flex justify-end space-x-2 pt-4 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="default" disabled={isSubmitting || !isDirty}>
              {isSubmitting ? 'Saving...' : item ? 'Save Changes' : 'Save Item'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
