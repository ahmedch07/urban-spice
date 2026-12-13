'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { customerFormSchema, type CustomerFormValues } from '@/lib/schemas/forms';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { X, AlertCircle } from 'lucide-react';
import type { CustomerItem } from '@/lib/types';

export function EditCustomerModal({
  customer,
  onClose,
  onSuccess,
}: {
  customer: CustomerItem;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [editErrorMsg, setEditErrorMsg] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: {
      name: customer.name || '',
      phone: customer.phone || '',
      whatsapp: customer.whatsapp || '',
      email: customer.email || '',
      address: customer.address || '',
      city: customer.city || 'Lahore',
      notes: customer.notes || '',
    },
  });

  const onUpdate = async (values: CustomerFormValues) => {
    setEditErrorMsg('');
    try {
      const res = await fetch('/api/pos/customers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: customer.id,
          ...values,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditErrorMsg(data.error || 'Failed to update customer');
        return;
      }
      onSuccess();
    } catch (err) {
      console.error('Failed to update customer', err);
      setEditErrorMsg('Network error updating customer');
    }
  };

  const onInvalid = () => {
    setEditErrorMsg('Please fill in all required fields properly');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-100">Edit Customer Profile</h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {editErrorMsg && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded-xl font-medium flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{editErrorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onUpdate, onInvalid)} className="space-y-3" noValidate>
          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">
              Customer Name *
            </label>
            <Input type="text" {...register('name')} error={!!errors.name} />
            {errors.name && (
              <p className="text-[11px] text-red-400 mt-1 font-medium">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">
              Contact Number *
            </label>
            <Input
              type="text"
              {...register('phone')}
              className="font-mono"
              error={!!errors.phone}
            />
            {errors.phone && (
              <p className="text-[11px] text-red-400 mt-1 font-medium">{errors.phone.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">
              Customer Address / Notes
            </label>
            <Textarea rows={2} {...register('address')} />
          </div>

          <div className="flex justify-end space-x-2 pt-4 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="default" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
