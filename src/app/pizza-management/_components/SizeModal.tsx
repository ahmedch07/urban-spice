'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { X, AlertCircle } from 'lucide-react';
import type { PizzaSizeItem } from '@/lib/types';

const sizeSchema = z.object({
  name: z.string().min(1, 'Size name is required'),
  code: z.string().min(1, 'Code is required'),
  sortOrder: z.coerce.number().default(0),
});

type SizeFormInput = z.input<typeof sizeSchema>;
type SizeFormValues = z.output<typeof sizeSchema>;

interface SizeModalProps {
  sizeItem: PizzaSizeItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function SizeModal({ sizeItem, onClose, onSuccess }: SizeModalProps) {
  const [sizeError, setSizeError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<SizeFormInput, unknown, SizeFormValues>({
    resolver: zodResolver(sizeSchema),
    defaultValues: {
      name: sizeItem?.name || '',
      code: sizeItem?.code || '',
      sortOrder: sizeItem?.sortOrder ?? 0,
    },
  });

  const onSave = async (values: SizeFormValues) => {
    setSizeError('');
    try {
      let res;
      if (sizeItem) {
        res = await fetch('/api/pizza-management/sizes', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: sizeItem.id,
            name: values.name,
            code: values.code.toUpperCase(),
            sortOrder: values.sortOrder,
          }),
        });
      } else {
        res = await fetch('/api/pizza-management/sizes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: values.name,
            code: values.code.toUpperCase(),
            sortOrder: values.sortOrder,
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        setSizeError(data.error || 'Failed to save size');
        return;
      }
      onSuccess();
    } catch (error) {
      console.error('Failed to save pizza size', error);
      setSizeError('Network error saving size');
    }
  };

  const onInvalid = () => {
    setSizeError('Please enter size name and abbreviation code');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <h3 className="text-base font-bold text-slate-100">
            {sizeItem ? 'Edit Pizza Size' : 'Add New Pizza Size'}
          </h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {sizeError && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs p-3 rounded-xl flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{sizeError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSave, onInvalid)} className="space-y-4" noValidate>
          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">Size Name *</label>
            <Input
              type="text"
              {...register('name')}
              placeholder="e.g. Small, Medium, Large, Jumbo, Party"
              error={!!errors.name}
            />
            {errors.name?.message && (
              <p className="text-[11px] text-red-400 mt-1 font-medium">
                {String(errors.name.message)}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">
                Code / Abbr *
              </label>
              <Input
                type="text"
                {...register('code')}
                placeholder="e.g. S, M, L, XL, XXL"
                className="font-mono uppercase"
                error={!!errors.code}
              />
              {errors.code?.message && (
                <p className="text-[11px] text-red-400 mt-1 font-medium">
                  {String(errors.code.message)}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">Sort Order</label>
              <Input type="number" {...register('sortOrder')} className="font-mono" />
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-4 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="default" disabled={isSubmitting || !isDirty}>
              {isSubmitting ? 'Saving...' : sizeItem ? 'Save Changes' : 'Save Size'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
