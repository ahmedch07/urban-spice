'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { X, AlertCircle } from 'lucide-react';

const newIngredientSchema = z.object({
  name: z.string().min(1, 'Ingredient name is required'),
  SKU: z.string().min(1, 'SKU is required'),
  unit: z.string().min(1, 'Unit is required'),
  currentStock: z.coerce.number().min(0, 'Current stock must be non-negative'),
  minStock: z.coerce.number().min(0, 'Min threshold must be non-negative'),
  costPerUnit: z.coerce.number().min(0, 'Cost per unit must be non-negative'),
  supplier: z.string().optional(),
});

type NewIngredientFormValues = z.infer<typeof newIngredientSchema>;

export function NewIngredientModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [errorMsg, setErrorMsg] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<NewIngredientFormValues>({
    resolver: zodResolver(newIngredientSchema),
    defaultValues: {
      name: '',
      SKU: '',
      unit: 'kg',
      currentStock: 50,
      minStock: 10,
      costPerUnit: 100,
      supplier: '',
    },
  });

  const onCreate = async (values: NewIngredientFormValues) => {
    setErrorMsg('');
    try {
      const res = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: 'CREATE_ITEM',
          name: values.name,
          SKU: values.SKU,
          unit: values.unit,
          currentStock: values.currentStock,
          minStock: values.minStock,
          costPerUnit: values.costPerUnit,
          supplier: values.supplier,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        setErrorMsg(data.error || 'Failed to create ingredient');
        return;
      }
      onSuccess();
    } catch (err) {
      console.error('Failed to create ingredient', err);
      setErrorMsg('Network error');
    }
  };

  const onInvalid = () => {
    setErrorMsg('Please fill in all ingredient fields correctly');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-100">Add Raw Ingredient</h3>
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

        <form onSubmit={handleSubmit(onCreate, onInvalid)} className="space-y-3" noValidate>
          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">
              Ingredient Name *
            </label>
            <Input
              type="text"
              {...register('name')}
              placeholder="e.g. Cheddar Cheese Blocks"
              error={!!errors.name}
            />
            {errors.name && (
              <p className="text-[11px] text-red-400 mt-1 font-medium">{errors.name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">SKU *</label>
              <Input type="text" {...register('SKU')} className="font-mono" error={!!errors.SKU} />
              {errors.SKU && (
                <p className="text-[11px] text-red-400 mt-1 font-medium">{errors.SKU.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">
                Unit (kg, l, pcs) *
              </label>
              <Input
                type="text"
                {...register('unit')}
                className="font-mono"
                error={!!errors.unit}
              />
              {errors.unit && (
                <p className="text-[11px] text-red-400 mt-1 font-medium">{errors.unit.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">
                Initial Stock
              </label>
              <Input
                type="number"
                step="0.01"
                {...register('currentStock')}
                className="font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">
                Min Threshold
              </label>
              <Input type="number" step="0.01" {...register('minStock')} className="font-mono" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">
                Cost Per Unit (Rs.)
              </label>
              <Input type="number" step="0.01" {...register('costPerUnit')} className="font-mono" />
            </div>
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">
                Supplier Name
              </label>
              <Input type="text" {...register('supplier')} placeholder="e.g. Metro Wholesale" />
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-4 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="default" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Add Ingredient'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
