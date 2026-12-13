'use client';

import { useState } from 'react';
import type { SuccessOrder } from './menu-utils';
import type { CheckoutFormValues } from '@/lib/schemas/forms';
import type { CartItem, Customer, MenuData, OrderType, PaymentMethod } from './types';
import { useLocalStorageState } from './use-landing-storage';

const defaultCustomer: Customer = { name: '', phone: '', address: '' };
const emptyCart: CartItem[] = [];

/** Cart persisted to localStorage, with merge-by-key helpers. */
export function useCart() {
  const [cart, setCart] = useLocalStorageState<CartItem[]>('urban-spice-cart', emptyCart, true);

  function addCartLine(key: string, quantity: number, createLine: () => CartItem) {
    setCart((currentCart) =>
      currentCart.some((item) => item.key === key)
        ? currentCart.map((item) =>
            item.key === key ? { ...item, quantity: item.quantity + quantity } : item,
          )
        : [...currentCart, createLine()],
    );
  }

  function changeQuantity(key: string, change: number) {
    setCart((current) =>
      current.flatMap((item) =>
        item.key !== key
          ? [item]
          : item.quantity + change > 0
            ? [{ ...item, quantity: item.quantity + change }]
            : [],
      ),
    );
  }

  function removeItem(key: string) {
    setCart((current) => current.filter((item) => item.key !== key));
  }

  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);
  const itemCount = cart.reduce((total, item) => total + item.quantity, 0);

  return { cart, setCart, addCartLine, changeQuantity, removeItem, subtotal, itemCount };
}

type UseCheckoutOptions = {
  menu: MenuData | undefined;
  cart: CartItem[];
  subtotal: number;
  setMessage: (message: string) => void;
  onPlaced: () => void;
};

/** Customer details, order options and the public order submission. */
export function useCheckout({ menu, cart, subtotal, setMessage, onPlaced }: UseCheckoutOptions) {
  const [customer, setCustomer] = useLocalStorageState<Customer>(
    'urban-spice-customer',
    defaultCustomer,
  );
  const [orderType, setOrderType] = useState<OrderType>('DELIVERY');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [placing, setPlacing] = useState(false);
  const [successOrder, setSuccessOrder] = useState<SuccessOrder>();

  const configuredDeliveryFee = Number(menu?.settings.defaultDeliveryFee || 0) || 0;
  const deliveryFee = orderType === 'DELIVERY' ? configuredDeliveryFee : 0;

  /** Called by the checkout form after its zod schema has passed. */
  async function placeOrder(values: CheckoutFormValues) {
    setMessage('');
    const { orderType, paymentMethod } = values;
    const customer: Customer = { name: values.name, phone: values.phone, address: values.address };
    const orderDeliveryFee = orderType === 'DELIVERY' ? configuredDeliveryFee : 0;
    setCustomer(customer);
    setOrderType(orderType);
    setPaymentMethod(paymentMethod);

    setPlacing(true);
    try {
      const response = await fetch('/api/public/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer,
          orderType,
          paymentMethod,
          items: cart,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(data.error || `Order could not be placed (error ${response.status}).`);
      setSuccessOrder({
        invoiceNo: data.order?.invoiceNo,
        createdAt: new Date().toISOString(),
        customer: { ...customer },
        orderType,
        paymentMethod,
        items: cart.map((item) => ({ ...item, toppingIds: [...item.toppingIds] })),
        subtotal,
        deliveryFee: orderDeliveryFee,
        grandTotal: Number(data.order?.grandTotal ?? subtotal + orderDeliveryFee),
        storeName: menu?.settings.storeName,
        storeLogo: menu?.settings.storeLogo,
      });
      window.localStorage.setItem('urban-spice-customer', JSON.stringify(customer));
      try {
        window.localStorage.setItem('urban_spice_new_online_order', String(Date.now()));
        window.dispatchEvent(new Event('urban_spice_new_online_order'));
      } catch (notifyError) {
        // Best-effort ping to open staff tabs; the order itself already succeeded.
        console.error('Could not broadcast new online order', notifyError);
      }
      onPlaced();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Unable to place order. Please try again.',
      );
    } finally {
      setPlacing(false);
    }
  }

  return {
    customer,
    setCustomer,
    orderType,
    setOrderType,
    paymentMethod,
    setPaymentMethod,
    placing,
    successOrder,
    clearSuccessOrder: () => setSuccessOrder(undefined),
    deliveryFee,
    placeOrder,
  };
}
