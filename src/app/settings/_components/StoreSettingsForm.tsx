'use client';

import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import ImageUploadInput from '@/components/ImageUploadInput';
import { toast } from '@/components/ui/sonner';
import { useApp } from '@/context/AppContext';
import { Store, CheckCircle2, AlertCircle, Save } from 'lucide-react';

const storeSettingsSchema = z.object({
  storeName: z.string().min(1, 'Shop name is required'),
  storeLogo: z.string().optional().default(''),
  storeAddress: z.string().min(1, 'Address is required'),
  storePhone: z.string().min(1, 'Phone number is required'),
  whatsappNumber: z.string().optional().default(''),
  storeEmail: z.string().optional().default(''),
  currency: z.string().min(1, 'Currency symbol is required'),
  taxRate: z.string().default('0'),
  taxEnabled: z.string().default('false'),
  invoicePrefix: z.string().min(1, 'Invoice prefix is required'),
  invoiceFooter: z.string().min(1, 'Receipt footer text is required'),
  openingTime: z.string().default('11:00 AM'),
  closingTime: z.string().default('02:00 AM'),
  socialMedia: z.string().optional().default(''),
  receiptSize: z.string().default('80mm'),
});

type StoreSettingsFormInput = z.input<typeof storeSettingsSchema>;
type StoreSettingsFormValues = z.output<typeof storeSettingsSchema>;

export function StoreSettingsForm() {
  const { storeSettings, refreshSettings } = useApp();
  const [savedMsg, setSavedMsg] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<StoreSettingsFormInput, unknown, StoreSettingsFormValues>({
    resolver: zodResolver(storeSettingsSchema),
    defaultValues: {
      storeName: storeSettings.storeName || 'Urban Spice',
      storeLogo: storeSettings.storeLogo || '/logo.png',
      storeAddress: storeSettings.storeAddress || '180 F, Near Klash Park, Millat Town, Faisalabad',
      storePhone: storeSettings.storePhone || '0300-5225898',
      whatsappNumber: storeSettings.whatsappNumber || '0300-5225898',
      storeEmail: storeSettings.storeEmail || 'orders@urbanspice.com',
      currency: storeSettings.currency || 'Rs.',
      taxRate: storeSettings.taxRate || '0',
      taxEnabled: (storeSettings.taxEnabled as 'true' | 'false') || 'false',
      invoicePrefix: storeSettings.invoicePrefix || 'INV',
      invoiceFooter: storeSettings.invoiceFooter || 'Thank you for ordering from Urban Spice!',
      openingTime: storeSettings.openingTime || '11:00 AM',
      closingTime: storeSettings.closingTime || '02:00 AM',
      socialMedia: storeSettings.socialMedia || '@urbanspicefaisalabad',
      receiptSize: (storeSettings.receiptSize as '80mm' | '58mm') || '80mm',
    },
  });

  useEffect(() => {
    if (storeSettings) {
      setValue('storeName', storeSettings.storeName || 'Urban Spice');
      setValue('storeLogo', storeSettings.storeLogo || '/logo.png');
      setValue('storeAddress', storeSettings.storeAddress || '');
      setValue('storePhone', storeSettings.storePhone || '');
      setValue('whatsappNumber', storeSettings.whatsappNumber || '');
      setValue('storeEmail', storeSettings.storeEmail || '');
      setValue('currency', storeSettings.currency || 'Rs.');
      setValue('taxRate', storeSettings.taxRate || '0');
      setValue('taxEnabled', (storeSettings.taxEnabled as 'true' | 'false') || 'false');
      setValue('invoicePrefix', storeSettings.invoicePrefix || 'INV');
      setValue('invoiceFooter', storeSettings.invoiceFooter || '');
      setValue('openingTime', storeSettings.openingTime || '11:00 AM');
      setValue('closingTime', storeSettings.closingTime || '02:00 AM');
      setValue('socialMedia', storeSettings.socialMedia || '');
      setValue('receiptSize', (storeSettings.receiptSize as '80mm' | '58mm') || '80mm');
    }
  }, [storeSettings, setValue]);

  const onSave = async (data: StoreSettingsFormValues) => {
    setErrorMsg('');
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: data }),
      });

      if (!res.ok) {
        const err = await res.json();
        setErrorMsg(err.error || 'Failed to save store settings to server.');
        toast.error(err.error || 'Failed to save store settings to server.');
        return;
      }

      setSavedMsg(true);
      await refreshSettings();
      toast.success('Store settings saved successfully!');
      setTimeout(() => setSavedMsg(false), 4000);
    } catch {
      setErrorMsg('Could not reach the server. Settings were not saved.');
      toast.error('Could not reach the server. Settings were not saved.');
    }
  };

  const onInvalid = () => {
    toast.error('Please check the form for errors and required fields');
    setErrorMsg('Please check the form for errors and required fields');
  };

  return (
    <form
      onSubmit={handleSubmit(onSave, onInvalid)}
      className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6 shadow-xl"
      noValidate
    >
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <h3 className="font-bold text-base text-slate-100 flex items-center space-x-2">
          <Store className="w-5 h-5 text-amber-400" />
          <span>Shop Branding, Contact & Parameters</span>
        </h3>

        {savedMsg && (
          <span className="text-xs text-emerald-400 font-bold flex items-center space-x-1">
            <CheckCircle2 className="w-4 h-4" />
            <span>Settings Saved Successfully!</span>
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Shop Name */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Shop Name *</label>
          <Input
            type="text"
            {...register('storeName')}
            className="font-semibold"
            error={!!errors.storeName}
          />
          {errors.storeName?.message && (
            <p className="text-[11px] text-red-400 mt-1 font-medium">
              {String(errors.storeName.message)}
            </p>
          )}
        </div>

        {/* Shop Logo */}
        <div className="sm:col-span-2 lg:col-span-3">
          <Controller
            name="storeLogo"
            control={control}
            render={({ field }) => (
              <ImageUploadInput
                label="Shop Logo"
                value={field.value ?? ''}
                onChange={field.onChange}
              />
            )}
          />
        </div>

        {/* Phone */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Shop Contact Phone *
          </label>
          <Input
            type="text"
            {...register('storePhone')}
            className="font-mono"
            error={!!errors.storePhone}
          />
          {errors.storePhone?.message && (
            <p className="text-[11px] text-red-400 mt-1 font-medium">
              {String(errors.storePhone.message)}
            </p>
          )}
        </div>

        {/* WhatsApp Number */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">WhatsApp Number</label>
          <Input type="text" {...register('whatsappNumber')} className="font-mono" />
        </div>

        {/* Store Email */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Shop Email</label>
          <Input type="email" {...register('storeEmail')} />
        </div>

        {/* Address */}
        <div className="sm:col-span-2 lg:col-span-3">
          <label className="block text-xs font-semibold text-slate-300 mb-1">Shop Address *</label>
          <Input type="text" {...register('storeAddress')} error={!!errors.storeAddress} />
          {errors.storeAddress?.message && (
            <p className="text-[11px] text-red-400 mt-1 font-medium">
              {String(errors.storeAddress.message)}
            </p>
          )}
        </div>

        {/* Tax % */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            GST Tax Rate (%)
          </label>
          <Input
            type="number"
            step="0.1"
            {...register('taxRate')}
            className="font-mono"
            error={!!errors.taxRate}
          />
        </div>

        {/* Invoice Prefix */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Invoice Prefix</label>
          <Input type="text" {...register('invoicePrefix')} className="font-mono" />
        </div>

        {/* Currency */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Currency Symbol</label>
          <Input type="text" {...register('currency')} className="font-mono" />
        </div>

        {/* Opening & Closing Times */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Opening Time</label>
          <Input type="text" {...register('openingTime')} placeholder="11:00 AM" />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Closing Time</label>
          <Input type="text" {...register('closingTime')} placeholder="02:00 AM" />
        </div>

        {/* Social Media */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Social Media Handle
          </label>
          <Input type="text" {...register('socialMedia')} placeholder="@urbanspicefaisalabad" />
        </div>

        {/* Invoice Footer */}
        <div className="sm:col-span-2 lg:col-span-3">
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Receipt Footer Message
          </label>
          <Textarea
            rows={2}
            {...register('invoiceFooter')}
            placeholder="Thank you for ordering from Urban Spice!"
          />
        </div>
      </div>

      {errorMsg && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs p-3.5 rounded-xl font-medium flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="pt-4 border-t border-slate-800 flex justify-end">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={isSubmitting}
          className="space-x-2"
        >
          <Save className="w-4 h-4" />
          <span>{isSubmitting ? 'Saving Settings...' : 'Save Shop Settings'}</span>
        </Button>
      </div>
    </form>
  );
}
