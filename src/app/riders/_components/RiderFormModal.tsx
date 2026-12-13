'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FieldError } from '@/components/ui/field-error';
import { riderFormSchema, type RiderFormInput, type RiderFormValues } from '@/lib/schemas/forms';
import { errorMessage, type RiderItem } from '@/lib/types';

/** Add or edit a delivery rider. `rider` = null registers a new one. */
export function RiderFormModal({
  rider,
  onClose,
  onSaved,
}: {
  rider: RiderItem | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [errorMsg, setErrorMsg] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RiderFormInput, unknown, RiderFormValues>({
    resolver: zodResolver(riderFormSchema),
    defaultValues: {
      name: rider?.name ?? '',
      phone: rider?.phone ?? '',
      vehicleNo: rider?.vehicleNo ?? '',
    },
  });

  const onSave = async (values: RiderFormValues) => {
    setErrorMsg('');
    try {
      const res = await fetch('/api/riders', {
        method: rider ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rider ? { id: rider.id, ...values } : values),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to save rider');
      onSaved(rider ? 'Rider updated successfully!' : 'Rider registered successfully!');
    } catch (err) {
      setErrorMsg(errorMessage(err, 'Failed to save rider'));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="font-extrabold text-base text-slate-100">
            {rider ? 'Edit Delivery Rider' : 'Register New Rider'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-slate-400 hover:text-slate-100 rounded-xl hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSave)} className="space-y-3.5" noValidate>
          <div>
            <label htmlFor="rider-name" className="block text-xs font-semibold text-slate-300 mb-1">
              Rider Full Name *
            </label>
            <Input
              id="rider-name"
              type="text"
              {...register('name')}
              placeholder="e.g. Muhammad Ali"
              error={!!errors.name}
              aria-invalid={!!errors.name}
            />
            <FieldError message={errors.name?.message} />
          </div>

          <div>
            <label
              htmlFor="rider-phone"
              className="block text-xs font-semibold text-slate-300 mb-1"
            >
              Phone Number *
            </label>
            <Input
              id="rider-phone"
              type="tel"
              inputMode="tel"
              {...register('phone')}
              placeholder="e.g. 0300-1234567"
              className="font-mono"
              error={!!errors.phone}
              aria-invalid={!!errors.phone}
            />
            <FieldError message={errors.phone?.message} />
          </div>

          <div>
            <label
              htmlFor="rider-vehicle"
              className="block text-xs font-semibold text-slate-300 mb-1"
            >
              Vehicle Registration #
            </label>
            <Input
              id="rider-vehicle"
              type="text"
              {...register('vehicleNo')}
              placeholder="e.g. FSD-9821 / Honda 125"
              className="font-mono"
              error={!!errors.vehicleNo}
              aria-invalid={!!errors.vehicleNo}
            />
            <FieldError message={errors.vehicleNo?.message} />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded-xl font-medium"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : rider ? 'Save Changes' : 'Register Rider'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
