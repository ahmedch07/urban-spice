'use client';

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import ImageUploadInput from '@/components/ImageUploadInput';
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
import { errorMessage, type CategoryItem, type ProductItem } from '@/lib/types';

const productSchema = z.object({
  name: z.string().min(1, 'Product name is required'),
  SKU: z.string().min(1, 'SKU is required'),
  categoryId: z.string().min(1, 'Please select a category'),
  basePrice: z.coerce
    .number({ invalid_type_error: 'Base price is required' })
    .positive('Base price must be greater than 0'),
  costPrice: z.coerce.number().min(0, 'Cost price must be non-negative').optional(),
  stock: z.coerce.number().min(0, 'Stock must be non-negative').optional(),
  minStock: z.coerce.number().min(0, 'Min stock must be non-negative').optional(),
  description: z.string().optional(),
  image: z.string().optional(),
  isPizza: z.boolean().optional(),
});

type ProductFormValues = z.infer<typeof productSchema>;

interface ProductModalProps {
  product: ProductItem | null;
  categories: CategoryItem[];
  onClose: () => void;
  onSuccess: () => void | Promise<void>;
}

export function ProductModal({ product, categories, onClose, onSuccess }: ProductModalProps) {
  const [formError, setFormError] = useState('');

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: product?.name || '',
      SKU: product?.SKU || '',
      categoryId: product?.categoryId || '',
      // New products start with an empty price box; zod coerces/validates it on submit.
      basePrice: product?.basePrice !== undefined ? product.basePrice : ('' as unknown as number),
      costPrice: product?.costPrice ?? 0,
      stock: product?.stock ?? 100,
      minStock: product?.minStock ?? 10,
      description: product?.description || '',
      image: product?.image || '',
      isPizza: product?.isPizza ?? false,
    },
  });

  const onSave = async (values: ProductFormValues) => {
    setFormError('');
    try {
      const payload = {
        name: values.name,
        SKU: values.SKU,
        categoryId: values.categoryId,
        basePrice: values.basePrice,
        costPrice: values.costPrice,
        stock: values.stock,
        minStock: values.minStock,
        description: values.description,
        image: values.image,
        isPizza: values.isPizza,
      };

      let res;
      if (product) {
        res = await fetch('/api/products', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: product.id, ...payload }),
        });
      } else {
        res = await fetch('/api/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || `Could not save product (error ${res.status})`);
        return;
      }
      await onSuccess();
    } catch (error) {
      setFormError(errorMessage(error, 'Network error saving product'));
    }
  };

  const onInvalid = () => {
    setFormError('Please fill in all required product fields correctly');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl p-6 shadow-2xl space-y-4 my-8">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <h3 className="text-base font-bold text-slate-100">
            {product ? 'Edit Product Catalog Item' : 'Add New Product Item'}
          </h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {formError && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs p-3 rounded-xl flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSave, onInvalid)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">
                Product Name *
              </label>
              <Input
                type="text"
                {...register('name')}
                placeholder="e.g. Chicken Fajita Pizza"
                error={!!errors.name}
              />
              {errors.name && (
                <p className="text-[11px] text-red-400 mt-1 font-medium">{errors.name.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">SKU *</label>
              <Input
                type="text"
                {...register('SKU')}
                placeholder="e.g. PIZ-FAJ-01"
                className="font-mono"
                error={!!errors.SKU}
              />
              {errors.SKU && (
                <p className="text-[11px] text-red-400 mt-1 font-medium">{errors.SKU.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">Category *</label>
              <Controller
                name="categoryId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger error={!!errors.categoryId}>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.categoryId && (
                <p className="text-[11px] text-red-400 mt-1 font-medium">
                  {errors.categoryId.message}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">
                Base Price (Rs.) *
              </label>
              <Input
                type="number"
                step="0.01"
                {...register('basePrice')}
                className="font-mono"
                error={!!errors.basePrice}
              />
              {errors.basePrice && (
                <p className="text-[11px] text-red-400 mt-1 font-medium">
                  {errors.basePrice.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">
                Cost Price (Rs.)
              </label>
              <Input type="number" step="0.01" {...register('costPrice')} className="font-mono" />
            </div>
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">Stock</label>
              <Input type="number" {...register('stock')} className="font-mono" />
            </div>
            <div>
              <label className="block text-xs text-slate-300 font-semibold mb-1">Min Stock</label>
              <Input type="number" {...register('minStock')} className="font-mono" />
            </div>
          </div>

          {/* Product Image Upload Component */}
          <div>
            <Controller
              name="image"
              control={control}
              render={({ field }) => (
                <ImageUploadInput
                  label="Product Image"
                  value={field.value || ''}
                  onChange={field.onChange}
                  placeholder="https://images.unsplash.com/..."
                  helpText="Upload a product photo from device or enter an image URL."
                />
              )}
            />
          </div>

          <div className="flex items-center space-x-2 pt-1">
            <input
              type="checkbox"
              id="isPizza"
              {...register('isPizza')}
              className="rounded border-slate-800 text-amber-500 focus:ring-amber-500"
            />
            <label
              htmlFor="isPizza"
              className="text-xs font-semibold text-slate-300 cursor-pointer"
            >
              Is Pizza (triggers Pizza Customizer modal on POS click)
            </label>
          </div>

          <div className="flex items-center justify-end space-x-2 pt-4 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="default" disabled={isSubmitting || !isDirty}>
              {isSubmitting ? 'Saving...' : product ? 'Save Changes' : 'Save Product'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
