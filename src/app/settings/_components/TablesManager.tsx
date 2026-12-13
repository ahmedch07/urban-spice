'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FieldError } from '@/components/ui/field-error';
import { tableFormSchema, type TableFormInput, type TableFormValues } from '@/lib/schemas/forms';
import { toast } from '@/components/ui/sonner';
import { useApp } from '@/context/AppContext';
import { Armchair, Plus, Trash2 } from 'lucide-react';

export function TablesManager() {
  const { tables, refreshTables } = useApp();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TableFormInput, unknown, TableFormValues>({
    resolver: zodResolver(tableFormSchema),
    defaultValues: { name: '', number: '', capacity: '4' },
  });

  const onAddTable = async (values: TableFormValues) => {
    if (tables.some((t) => t.number === values.number)) {
      setError('number', { message: `Table number ${values.number} already exists` });
      return;
    }
    try {
      const res = await fetch('/api/tables', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Failed to add table');
        return;
      }
      toast.success(`Table ${values.name} created!`);
      reset({ name: '', number: '', capacity: String(values.capacity) });
      await refreshTables();
    } catch {
      toast.error('Network error adding table');
    }
  };

  const handleDeleteTable = async (tableId: string, tableName: string) => {
    if (!confirm(`Are you sure you want to remove ${tableName}?`)) return;
    try {
      const res = await fetch(`/api/tables/${tableId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to delete table');
        return;
      }
      toast.success(`${tableName} deleted`);
      await refreshTables();
    } catch {
      toast.error('Failed to delete table');
    }
  };

  const handleTableStatusChange = async (tableId: string, status: 'AVAILABLE' | 'RESERVED') => {
    try {
      const res = await fetch(`/api/tables/${tableId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to update table status');
        return;
      }
      toast.success(`Table marked ${status === 'RESERVED' ? 'Reserved' : 'Available'}`);
      await refreshTables();
    } catch {
      toast.error('Failed to update table status');
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-xl">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <h3 className="font-bold text-base text-slate-100 flex items-center space-x-2">
          <Armchair className="w-5 h-5 text-amber-400" />
          <span>Restaurant Dine-In Tables Configuration</span>
        </h3>
        <span className="text-xs text-slate-400 font-mono">
          {tables.length} Total Tables Configured
        </span>
      </div>

      {/* Add Table Form */}
      <form
        onSubmit={handleSubmit(onAddTable)}
        noValidate
        className="bg-slate-950 p-4 rounded-2xl border border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3 items-start"
      >
        <div>
          <label htmlFor="table-name" className="block text-xs font-semibold text-slate-300 mb-1">
            Table Name *
          </label>
          <Input
            id="table-name"
            type="text"
            {...register('name')}
            placeholder="e.g. Table 13 / Patio 1"
            error={!!errors.name}
            aria-invalid={!!errors.name}
          />
          <FieldError message={errors.name?.message} />
        </div>

        <div>
          <label htmlFor="table-number" className="block text-xs font-semibold text-slate-300 mb-1">
            Table Number *
          </label>
          <Input
            id="table-number"
            type="number"
            inputMode="numeric"
            min={1}
            {...register('number')}
            placeholder="e.g. 13"
            error={!!errors.number}
            aria-invalid={!!errors.number}
          />
          <FieldError message={errors.number?.message} />
        </div>

        <div>
          <label
            htmlFor="table-capacity"
            className="block text-xs font-semibold text-slate-300 mb-1"
          >
            Seating Capacity
          </label>
          <Input
            id="table-capacity"
            type="number"
            inputMode="numeric"
            min={1}
            {...register('capacity')}
            placeholder="4"
            error={!!errors.capacity}
            aria-invalid={!!errors.capacity}
          />
          <FieldError message={errors.capacity?.message} />
        </div>

        <Button type="submit" variant="primary" disabled={isSubmitting} className="w-full sm:mt-5">
          <Plus className="w-4 h-4 mr-1" />
          <span>{isSubmitting ? 'Adding...' : 'Add Table'}</span>
        </Button>
      </form>

      {/* Tables List */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 pt-2">
        {tables.map((table) => (
          <div
            key={table.id}
            className="bg-slate-950 border border-slate-800 p-3.5 rounded-2xl flex items-center justify-between group hover:border-slate-700 transition-colors"
          >
            <div className="min-w-0">
              <div className="font-extrabold text-sm text-slate-100 font-mono">{table.name}</div>
              <div className="text-[11px] text-slate-400">
                {table.capacity} Seats • {table.status}
              </div>
              {table.status !== 'OCCUPIED' && (
                <button
                  type="button"
                  onClick={() =>
                    handleTableStatusChange(
                      table.id,
                      table.status === 'RESERVED' ? 'AVAILABLE' : 'RESERVED',
                    )
                  }
                  className={`mt-2 text-[10px] font-bold rounded-md px-2 py-1 border ${
                    table.status === 'RESERVED'
                      ? 'border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10'
                      : 'border-violet-500/40 text-violet-400 hover:bg-violet-500/10'
                  }`}
                >
                  {table.status === 'RESERVED' ? 'Mark Available' : 'Reserve'}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleDeleteTable(table.id, table.name)}
              className="p-1.5 text-slate-500 hover:text-red-400 rounded-lg hover:bg-slate-900 transition-colors"
              title={`Delete ${table.name}`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
