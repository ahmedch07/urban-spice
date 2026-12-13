'use client';

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { editEmployeeFormSchema, type EditEmployeeFormValues } from '@/lib/schemas/forms';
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
import type { EmployeeRecord } from '@/lib/types';

export function EditEmployeeModal({
  employee,
  onClose,
  onSuccess,
}: {
  employee: EmployeeRecord;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [editErrorMsg, setEditErrorMsg] = useState('');

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<EditEmployeeFormValues>({
    resolver: zodResolver(editEmployeeFormSchema),
    defaultValues: {
      name: employee.name || '',
      email: employee.email || '',
      phone: employee.phone || '',
      password: '',
      role: employee.role || 'CASHIER',
    },
  });

  const onUpdate = async (values: EditEmployeeFormValues) => {
    setEditErrorMsg('');
    try {
      const res = await fetch('/api/employees', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: employee.id,
          name: values.name,
          email: values.email,
          phone: values.phone,
          role: values.role,
          password: values.password && values.password.trim() !== '' ? values.password : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditErrorMsg(data.error || 'Failed to update employee');
        return;
      }
      onSuccess();
    } catch (err) {
      console.error('Failed to update employee', err);
      setEditErrorMsg('Network error');
    }
  };

  const onInvalid = () => {
    setEditErrorMsg('Please fill in all required fields properly');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-100">Edit Staff Account</h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {editErrorMsg && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded-xl flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{editErrorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onUpdate, onInvalid)} className="space-y-3" noValidate>
          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">
              Employee Name *
            </label>
            <Input type="text" {...register('name')} error={!!errors.name} />
            {errors.name && (
              <p className="text-[11px] text-red-400 mt-1 font-medium">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">
              Email Address *
            </label>
            <Input type="email" {...register('email')} error={!!errors.email} />
            {errors.email && (
              <p className="text-[11px] text-red-400 mt-1 font-medium">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">Phone Number</label>
            <Input type="text" {...register('phone')} className="font-mono" />
          </div>

          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">
              New Password{' '}
              <span className="text-slate-500 font-normal">(Leave blank to keep unchanged)</span>
            </label>
            <Input type="password" placeholder="••••••••" {...register('password')} />
          </div>

          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">Role *</label>
            <Controller
              name="role"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger error={!!errors.role}>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CASHIER">CASHIER (POS & Billing only)</SelectItem>
                    <SelectItem value="ADMIN">ADMIN (Full Control)</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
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
