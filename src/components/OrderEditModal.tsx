'use client';

import { useState } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { OptionSelect } from '@/components/ui/option-select';
import { FieldError } from '@/components/ui/field-error';
import { OrderRecord, ProductItem } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';
import { useApp } from '@/context/AppContext';
import {
  ORDER_STATUSES,
  orderEditFormSchema,
  type OrderEditFormInput,
  type OrderEditFormValues,
} from '@/lib/schemas/forms';

const ORDER_TYPE_OPTIONS = [
  { value: 'DINE_IN', label: 'Dine In (Table)' },
  { value: 'TAKEAWAY', label: 'Takeaway Counter' },
  { value: 'DELIVERY', label: 'Delivery Order' },
];

const PAYMENT_METHOD_OPTIONS = ['CASH', 'CARD', 'BANK', 'ONLINE'].map((value) => ({
  value,
  label: value,
}));

interface OrderEditModalProps {
  order: OrderRecord | null;
  products: ProductItem[];
  isSaving?: boolean;
  errorMsg?: string;
  onClose: () => void;
  onSave: (updates: OrderEditFormValues) => void;
}

/** Mounts the form per order, so opening another order starts from its saved values. */
export default function OrderEditModal(props: OrderEditModalProps) {
  if (!props.order) return null;
  return <OrderEditForm key={props.order.id} {...props} order={props.order} />;
}

function OrderEditForm({
  order,
  products,
  isSaving = false,
  errorMsg = '',
  onClose,
  onSave,
}: OrderEditModalProps & { order: OrderRecord }) {
  const { riders } = useApp();
  const [selectedProductId, setSelectedProductId] = useState('');
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<OrderEditFormInput, unknown, OrderEditFormValues>({
    resolver: zodResolver(orderEditFormSchema),
    defaultValues: {
      status: order.status || 'PENDING',
      paymentStatus: order.paymentStatus || 'UNPAID',
      orderType: order.orderType || 'DINE_IN',
      paymentMethod: order.paymentMethod || 'CASH',
      tableNo: order.tableNo || '',
      riderId: order.riderId || '',
      items: (order.items || []).map((item) => ({
        productId: item.productId,
        productName: item.productName,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        toppings: item.toppings || [],
      })),
    },
  });
  const { fields, append, update, remove } = useFieldArray({ control, name: 'items' });
  const orderType = useWatch({ control, name: 'orderType' });
  const items = useWatch({ control, name: 'items' }) ?? [];

  const editableProducts = products.filter((product) => product.active && !product.isPizza);
  const itemsTotal = items.reduce(
    (sum, item) =>
      sum +
      (item.unitPrice +
        (item.toppings || []).reduce<number>(
          (toppingSum, topping) => toppingSum + (topping.price || 0),
          0,
        )) *
        item.quantity,
    0,
  );

  const updateQuantity = (index: number, delta: number) => {
    const item = items[index];
    if (!item) return;
    const quantity = item.quantity + delta;
    if (quantity > 0) update(index, { ...item, quantity });
    else remove(index);
  };

  const addProduct = () => {
    const product = editableProducts.find((item) => item.id === selectedProductId);
    if (!product) return;
    const existingIndex = items.findIndex(
      (item) => item.productId === product.id && (!item.toppings || item.toppings.length === 0),
    );
    if (existingIndex < 0) {
      append({
        productId: product.id,
        productName: product.name,
        unitPrice: product.basePrice,
        quantity: 1,
        toppings: [],
      });
    } else {
      const existing = items[existingIndex];
      update(existingIndex, { ...existing, quantity: existing.quantity + 1 });
    }
    setSelectedProductId('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <form
        noValidate
        onSubmit={handleSubmit(onSave)}
        className="w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
      >
        <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-100">Edit Order</h2>
            <p className="mt-0.5 text-xs font-mono text-amber-400">{order.invoiceNo}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close"
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-slate-300">
            Kitchen Status
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <OptionSelect
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  options={ORDER_STATUSES.map((value) => ({ value, label: value }))}
                  className="mt-1 font-bold"
                />
              )}
            />
          </label>

          <label className="text-xs font-semibold text-slate-300">
            Payment Status
            <Controller
              control={control}
              name="paymentStatus"
              render={({ field }) => (
                <OptionSelect
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  options={[
                    { value: 'UNPAID', label: 'UNPAID (Open Tab)' },
                    { value: 'PAID', label: 'PAID (Settled)' },
                    ...(order.paymentStatus === 'PARTIAL'
                      ? [{ value: 'PARTIAL', label: 'PARTIAL' }]
                      : []),
                  ]}
                  className="mt-1 font-bold text-amber-400"
                />
              )}
            />
          </label>

          <label className="text-xs font-semibold text-slate-300">
            Order Type
            <Controller
              control={control}
              name="orderType"
              render={({ field }) => (
                <OptionSelect
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  options={ORDER_TYPE_OPTIONS}
                  className="mt-1"
                />
              )}
            />
          </label>

          {orderType === 'DINE_IN' ? (
            <label className="text-xs font-semibold text-slate-300">
              Table Name / No.
              <Input
                {...register('tableNo')}
                placeholder="e.g. Table 1"
                className="mt-1 font-mono font-bold text-xs"
                error={!!errors.tableNo}
                aria-invalid={!!errors.tableNo}
              />
              <FieldError message={errors.tableNo?.message} />
            </label>
          ) : orderType === 'DELIVERY' ? (
            <label className="text-xs font-semibold text-slate-300">
              Assigned Delivery Rider
              <Controller
                control={control}
                name="riderId"
                render={({ field }) => (
                  <OptionSelect
                    value={field.value}
                    onValueChange={field.onChange}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    options={[
                      { value: '', label: '-- No Rider Assigned --' },
                      ...riders.map((r) => ({ value: r.id, label: `${r.name} (${r.phone})` })),
                    ]}
                    className="mt-1 font-mono"
                  />
                )}
              />
            </label>
          ) : (
            <div />
          )}

          <label className="text-xs font-semibold text-slate-300 sm:col-span-2">
            Payment Method
            <Controller
              control={control}
              name="paymentMethod"
              render={({ field }) => (
                <OptionSelect
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  options={PAYMENT_METHOD_OPTIONS}
                  className="mt-1"
                />
              )}
            />
          </label>
        </div>

        {/* Ordered Items Editor */}
        <div className="mt-5 border-t border-slate-800 pt-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-300">
              Ordered Items
            </p>
            <span className="font-mono text-sm font-black text-amber-400">
              {formatCurrency(itemsTotal)}
            </span>
          </div>
          <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
            {fields.map((field, index) => {
              const item = items[index] ?? field;
              return (
                <div
                  key={field.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950 p-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-100">{item.productName}</p>
                    <p className="text-[10px] text-slate-400">
                      {formatCurrency(item.unitPrice)} each
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateQuantity(index, -1)}
                      className="h-7 w-7 rounded-lg border border-slate-700 text-sm font-bold text-slate-300 hover:border-amber-500"
                    >
                      −
                    </button>
                    <span className="w-5 text-center font-mono text-xs font-bold text-slate-100">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(index, 1)}
                      className="h-7 w-7 rounded-lg border border-slate-700 text-sm font-bold text-slate-300 hover:border-amber-500"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      className="ml-1 text-xs font-bold text-rose-400 hover:text-rose-300"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
            {fields.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-700 p-3 text-center text-xs text-slate-400">
                Add at least one item before saving.
              </p>
            )}
          </div>
          <FieldError
            message={
              errors.items?.message ??
              errors.items?.root?.message ??
              errors.items?.find?.((e) => e?.quantity)?.quantity?.message
            }
          />
          <div className="mt-3 flex gap-2">
            <OptionSelect
              value={selectedProductId}
              onValueChange={setSelectedProductId}
              placeholder="Add menu item..."
              aria-label="Menu item to add"
              options={editableProducts.map((product) => ({
                value: product.id,
                label: `${product.name} — ${formatCurrency(product.basePrice)}`,
              }))}
              className="min-w-0 flex-1"
              contentClassName="max-h-64"
            />
            <Button
              type="button"
              variant="outline"
              onClick={addProduct}
              disabled={!selectedProductId}
            >
              Add
            </Button>
          </div>
        </div>

        {errorMsg && (
          <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
            {errorMsg}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-3 border-t border-slate-800 pt-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSaving || fields.length === 0}>
            {isSaving ? 'Saving...' : 'Save Order Changes'}
          </Button>
        </div>
      </form>
    </div>
  );
}
