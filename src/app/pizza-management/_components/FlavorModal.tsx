'use client';

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import ImageUploadInput from '@/components/ImageUploadInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { X, AlertCircle } from 'lucide-react';
import { errorMessage, type PizzaFlavorItem, type PizzaSizeItem } from '@/lib/types';

const flavorSchema = z.object({
  name: z.string().min(1, 'Flavor name is required'),
  description: z.string().optional(),
  image: z.string().optional(),
  prices: z
    .record(z.string(), z.coerce.number().min(0, 'Price must be zero or greater'))
    .default({}),
  sortOrder: z.coerce.number().default(0),
});

type FlavorFormInput = z.input<typeof flavorSchema>;
type FlavorFormValues = z.output<typeof flavorSchema>;

interface FlavorModalProps {
  flavor: PizzaFlavorItem | null;
  sizes: PizzaSizeItem[];
  onClose: () => void;
  onSuccess: () => void | Promise<void>;
}

export function FlavorModal({ flavor, sizes, onClose, onSuccess }: FlavorModalProps) {
  const [flavorError, setFlavorError] = useState('');

  const defaultPrices: Record<string, number> = {};
  sizes.forEach((s, idx) => {
    const existing = flavor?.flavorPrices?.find((fp) => fp.sizeId === s.id);
    defaultPrices[s.id] = existing ? existing.price : 700 + idx * 300;
  });

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FlavorFormInput, unknown, FlavorFormValues>({
    resolver: zodResolver(flavorSchema),
    defaultValues: {
      name: flavor?.name || '',
      description: flavor?.description || '',
      image: flavor?.image || '',
      prices: defaultPrices,
    },
  });

  const onSave = async (values: FlavorFormValues) => {
    setFlavorError('');

    try {
      const pricesArray = Object.entries(values.prices ?? {}).map(([sizeId, price]) => ({
        sizeId,
        price: Number(price) || 0,
      }));
      let res;
      if (flavor) {
        res = await fetch('/api/pizza-management/flavors', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: flavor.id,
            name: values.name,
            description: values.description,
            image: values.image,
            prices: pricesArray,
          }),
        });
      } else {
        res = await fetch('/api/pizza-management/flavors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: values.name,
            description: values.description,
            image: values.image,
            prices: pricesArray,
          }),
        });
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFlavorError(data.error || `Could not save pizza flavor (error ${res.status})`);
        return;
      }
      await onSuccess();
    } catch (error) {
      setFlavorError(errorMessage(error, 'Network error saving flavor'));
    }
  };

  const onInvalid = () => {
    setFlavorError('Please enter a valid flavor name and prices');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl p-6 space-y-4 shadow-2xl my-8">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <h3 className="text-base font-bold text-slate-100">
            {flavor ? 'Edit Pizza Flavor & Size Prices' : 'Add New Pizza Flavor'}
          </h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {flavorError && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs p-3 rounded-xl flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{flavorError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSave, onInvalid)} className="space-y-4" noValidate>
          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">
              Pizza Flavor Name *
            </label>
            <Input
              type="text"
              {...register('name')}
              placeholder="e.g. Chicken Tikka Special"
              error={!!errors.name}
            />
            {errors.name?.message && (
              <p className="text-[11px] text-red-400 mt-1 font-medium">
                {String(errors.name.message)}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">
              Flavor Description
            </label>
            <Textarea
              rows={2}
              {...register('description')}
              placeholder="Ingredients, toppings, spicy level..."
            />
          </div>

          <div>
            <Controller
              name="image"
              control={control}
              render={({ field }) => (
                <ImageUploadInput
                  label="Pizza Flavor Image"
                  value={field.value || ''}
                  onChange={field.onChange}
                  placeholder="https://images.unsplash.com/..."
                  helpText="Upload a flavor photo from device or paste an image URL."
                />
              )}
            />
          </div>

          {/* Set Size Prices */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <label className="block text-xs text-amber-400 font-bold uppercase">
                Configure Price per Size (Rs.)
              </label>
              <span className="text-[11px] text-slate-500">Edit values below</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {sizes.map((s) => (
                <div key={s.id} className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[11px] text-slate-400 font-bold block mb-1">
                    {s.name} ({s.code})
                  </span>
                  <Input
                    type="number"
                    step="0.01"
                    {...register(`prices.${s.id}`)}
                    className="font-mono"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-4 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="default" disabled={isSubmitting || !isDirty}>
              {isSubmitting ? 'Saving...' : flavor ? 'Save Changes' : 'Save Flavor'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
