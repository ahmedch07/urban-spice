'use client';

import { useEffect, useState } from 'react';
import type { SuccessOrder } from './menu-utils';
import type { CheckoutFormValues } from '@/lib/schemas/forms';
import type { CartItem, Customer, MenuData, OrderType, PaymentMethod } from './types';
import { useLocalStorageState } from './use-landing-storage';
import { api } from '@/lib/api-client';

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
  // Customer details are never remembered: every order starts with empty fields.
  // They live in memory only while this order is being filled in.
  const [customer, setCustomer] = useState<Customer>(defaultCustomer);

  // Earlier versions saved the details in the browser; remove what is left there.
  useEffect(() => {
    window.localStorage.removeItem('urban-spice-customer');
  }, []);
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
      const data = await api.post<{ order?: { invoiceNo?: string; grandTotal?: number } }>(
        '/api/public/orders',
        { customer, orderType, paymentMethod, items: cart },
        { errorMessage: 'Your order could not be placed. Please try again.' },
      );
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
      setCustomer(defaultCustomer);
      try {
        window.localStorage.setItem('urban_spice_new_online_order', String(Date.now()));
        window.dispatchEvent(new Event('urban_spice_new_online_order'));
      } catch {
        // Best-effort ping to open staff tabs; the order itself already succeeded.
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
