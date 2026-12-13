'use client';

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { X, AlertCircle } from 'lucide-react';
import type { InventoryItemRecord } from '@/lib/types';

const stockAdjustmentSchema = z.object({
  type: z.enum(['ADD', 'REMOVE', 'WASTE', 'ADJUSTMENT']),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  notes: z.string().optional(),
});

type StockAdjustmentFormValues = z.infer<typeof stockAdjustmentSchema>;

export function StockAdjustmentModal({
  item,
  onClose,
  onSuccess,
}: {
  item: InventoryItemRecord;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [errorMsg, setErrorMsg] = useState('');

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<StockAdjustmentFormValues>({
    resolver: zodResolver(stockAdjustmentSchema),
    defaultValues: {
      type: 'ADD',
      quantity: 1,
      notes: '',
    },
  });

  const onSave = async (values: StockAdjustmentFormValues) => {
    setErrorMsg('');
    try {
      const res = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: 'STOCK_TRANSACTION',
          inventoryItemId: item.id,
          type: values.type,
          quantity: values.quantity,
          notes: values.notes,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        setErrorMsg(data.error || 'Failed to adjust stock');
        return;
      }
      onSuccess();
    } catch (err) {
      console.error('Failed to adjust stock', err);
      setErrorMsg('Network error');
    }
  };

  const onInvalid = () => {
    setErrorMsg('Please enter a valid adjustment quantity');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-100">
            Adjust Stock: <span className="text-amber-400">{item.name}</span>
          </h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded-xl flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSave, onInvalid)} className="space-y-3" noValidate>
          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">
              Transaction Type
            </label>
            <Controller
              name="type"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select transaction type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ADD">ADD (+) Purchase / Restock</SelectItem>
                    <SelectItem value="REMOVE">REMOVE (-) Usage</SelectItem>
                    <SelectItem value="WASTE">WASTE (-) Spoilage / Expired</SelectItem>
                    <SelectItem value="ADJUSTMENT">ADJUSTMENT (=) Set Exact Stock</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">
              Quantity ({item.unit}) *
            </label>
            <Input
              type="number"
              step="0.01"
              {...register('quantity')}
              className="font-mono font-bold"
              error={!!errors.quantity}
            />
            {errors.quantity && (
              <p className="text-[11px] text-red-400 mt-1 font-medium">{errors.quantity.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">
              Notes / Reason
            </label>
            <Input
              type="text"
              {...register('notes')}
              placeholder="e.g. Weekly Restock Invoice #884"
            />
          </div>

          <div className="flex justify-end space-x-2 pt-4 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="default" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Stock Change'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
