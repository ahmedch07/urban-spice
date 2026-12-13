'use client';

import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MapPin, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatMoney } from './menu-utils';
import type { Customer, OrderType, PaymentMethod } from './types';
import { checkoutFormSchema, type CheckoutFormValues } from '@/lib/schemas/forms';

type CheckoutFormProps = {
  customer: Customer;
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  subtotal: number;
  deliveryFee: number;
  message: string;
  placing: boolean;
  onCustomerChange: (customer: Customer) => void;
  onOrderTypeChange: (type: OrderType) => void;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  onPlaceOrder: (values: CheckoutFormValues) => void;
};

export function CheckoutForm(props: CheckoutFormProps) {
  const {
    customer,
    subtotal,
    deliveryFee,
    message,
    placing,
    onCustomerChange,
    onOrderTypeChange,
    onPaymentMethodChange,
    onPlaceOrder,
  } = props;
  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitted },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: {
      name: customer.name,
      phone: customer.phone,
      address: customer.address,
      orderType: props.orderType,
      paymentMethod: props.paymentMethod,
    },
  });
  const orderType = useWatch({ control, name: 'orderType' });

  // Keep the saved draft (and, below, the delivery fee) in step with what is typed.
  const syncCustomer = () => {
    const { name, phone, address } = getValues();
    onCustomerChange({ name, phone, address });
  };

  const chooseOrderType = (type: OrderType) => {
    setValue('orderType', type, { shouldValidate: isSubmitted });
    onOrderTypeChange(type);
  };

  const fieldClassName =
    'h-11 rounded-xl border-stone-200 bg-white text-[#3d0a16] placeholder:text-stone-400 focus-visible:border-[#78001b] focus-visible:ring-[#78001b]/20';
  const labelClassName = 'mb-1.5 block text-xs font-bold text-[#3d0a16]';
  const invalidClassName =
    'border-red-400 focus-visible:border-red-500 focus-visible:ring-red-500/20';
  const fieldError = (id: string, message?: string) =>
    message ? (
      <p id={id} role="alert" className="mt-1 text-xs font-medium text-red-600">
        {message}
      </p>
    ) : null;
  const serveOption = (active: boolean) =>
    `flex h-12 items-center justify-center gap-2 rounded-xl border text-sm font-bold transition-colors ${
      active
        ? 'border-[#4a0a18] bg-[#4a0a18] text-white'
        : 'border-stone-200 bg-white text-[#3d0a16] hover:border-[#4a0a18]'
    }`;
  const total = subtotal + (orderType === 'DELIVERY' ? deliveryFee : 0);

  return (
    <form className="space-y-5" noValidate onSubmit={handleSubmit(onPlaceOrder)}>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={serveOption(orderType === 'DELIVERY')}
          aria-pressed={orderType === 'DELIVERY'}
          onClick={() => chooseOrderType('DELIVERY')}
        >
          <MapPin className="h-4 w-4" />
          Delivery
        </button>
        <button
          type="button"
          className={serveOption(orderType === 'TAKEAWAY')}
          aria-pressed={orderType === 'TAKEAWAY'}
          onClick={() => chooseOrderType('TAKEAWAY')}
        >
          <ShoppingBag className="h-4 w-4" />
          Takeaway
        </button>
      </div>

      <div className="space-y-3">
        <label className="block">
          <span className={labelClassName}>Name</span>
          <Input
            className={`${fieldClassName} ${errors.name ? invalidClassName : ''}`}
            placeholder="Your name"
            autoComplete="name"
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? 'checkout-name-error' : undefined}
            {...register('name', { onChange: syncCustomer })}
          />
          {fieldError('checkout-name-error', errors.name?.message)}
        </label>
        <label className="block">
          <span className={labelClassName}>Phone</span>
          <Input
            className={`${fieldClassName} ${errors.phone ? invalidClassName : ''}`}
            placeholder="03xx xxxxxxx"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            aria-invalid={!!errors.phone}
            aria-describedby={errors.phone ? 'checkout-phone-error' : undefined}
            {...register('phone', { onChange: syncCustomer })}
          />
          {fieldError('checkout-phone-error', errors.phone?.message)}
        </label>
        {orderType === 'DELIVERY' && (
          <label className="block">
            <span className={labelClassName}>Delivery address</span>
            <Textarea
              className={`${fieldClassName} h-auto min-h-20 ${errors.address ? invalidClassName : ''}`}
              placeholder="House, street, area"
              autoComplete="street-address"
              aria-invalid={!!errors.address}
              aria-describedby={errors.address ? 'checkout-address-error' : undefined}
              {...register('address', { onChange: syncCustomer })}
            />
            {fieldError('checkout-address-error', errors.address?.message)}
          </label>
        )}
        <div>
          <span className={labelClassName}>Payment</span>
          <Controller
            control={control}
            name="paymentMethod"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value as PaymentMethod);
                  onPaymentMethodChange(value as PaymentMethod);
                }}
              >
                <SelectTrigger className={fieldClassName} aria-label="Payment method">
                  <SelectValue placeholder="Payment method" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Cash on Delivery / Collection</SelectItem>
                  <SelectItem value="ONLINE">Online Payment (pending)</SelectItem>
                  <SelectItem value="CARD">Card Payment (pending)</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
          {fieldError('checkout-payment-error', errors.paymentMethod?.message)}
        </div>
      </div>

      <div className="rounded-2xl bg-white p-4 text-sm text-stone-600 ring-1 ring-stone-200/70">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span className="font-bold tabular-nums text-[#3d0a16]">{formatMoney(subtotal)}</span>
        </div>
        {orderType === 'DELIVERY' && (
          <div className="mt-2 flex justify-between">
            <span>Delivery</span>
            <span className="font-bold tabular-nums text-[#3d0a16]">
              {formatMoney(deliveryFee)}
            </span>
          </div>
        )}
        <div className="mt-3 flex items-baseline justify-between border-t border-dashed border-stone-200 pt-3">
          <span className="font-bold text-[#3d0a16]">Total</span>
          <span className="text-xl font-black tabular-nums text-[#3d0a16]">
            {formatMoney(total)}
          </span>
        </div>
      </div>

      {message && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700" role="alert">
          {message}
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        className="h-12 w-full rounded-xl bg-[#78001b] text-sm font-bold text-white hover:bg-[#5c0014]"
        disabled={placing}
      >
        {placing ? 'Placing order…' : `Place order · ${formatMoney(total)}`}
      </Button>
    </form>
  );
}
