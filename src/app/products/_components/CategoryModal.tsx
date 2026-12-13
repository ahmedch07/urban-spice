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
import type { CategoryItem } from '@/lib/types';

const categorySchema = z.object({
  name: z.string().min(1, 'Category name is required'),
  description: z.string().optional(),
  image: z.string().optional(),
});

type CategoryFormValues = z.infer<typeof categorySchema>;

interface CategoryModalProps {
  category: CategoryItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function CategoryModal({ category, onClose, onSuccess }: CategoryModalProps) {
  const [catError, setCatError] = useState('');

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: category?.name || '',
      description: category?.description || '',
      image: category?.image || '',
    },
  });

  const onSave = async (values: CategoryFormValues) => {
    setCatError('');
    try {
      const slug = values.name
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '');
      const payload = {
        name: values.name,
        slug,
        description: values.description,
        image: values.image,
      };

      let res;
      if (category) {
        res = await fetch('/api/categories', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: category.id, ...payload }),
        });
      } else {
        res = await fetch('/api/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        setCatError(data.error || 'Failed to save category');
        return;
      }
      onSuccess();
    } catch (error) {
      console.error('Failed to save category', error);
      setCatError('Network error saving category');
    }
  };

  const onInvalid = () => {
    setCatError('Please enter a valid category name');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl p-6 shadow-2xl space-y-4 my-8">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <h3 className="text-base font-bold text-slate-100">
            {category ? 'Edit Category Details & Image' : 'Create New Category'}
          </h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {catError && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs p-3 rounded-xl flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{catError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSave, onInvalid)} className="space-y-4" noValidate>
          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">
              Category Name *
            </label>
            <Input
              type="text"
              {...register('name')}
              placeholder="e.g. Gourmet Pizzas, Beverages, Side Orders"
              error={!!errors.name}
            />
            {errors.name && (
              <p className="text-[11px] text-red-400 mt-1 font-medium">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">Description</label>
            <Textarea rows={2} {...register('description')} placeholder="Category description..." />
          </div>

          {/* Category Image Upload Component */}
          <div>
            <Controller
              name="image"
              control={control}
              render={({ field }) => (
                <ImageUploadInput
                  label="Category Image"
                  value={field.value || ''}
                  onChange={field.onChange}
                  placeholder="https://images.unsplash.com/..."
                  helpText="Upload a category icon/image or paste an image URL."
                />
              )}
            />
          </div>

          <div className="flex items-center justify-end space-x-2 pt-4 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="default" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Category'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
