'use client';

import { useState } from 'react';
import { toast } from '@/components/ui/sonner';
import {
  addItemToCart,
  removeCartItem,
  updateCartItemQuantity,
  type DiscountType,
} from '@/components/POS/cart-math';
import type {
  CartItem,
  CustomerItem,
  OrderRecord,
  OrderType,
  RestaurantTableItem,
  RiderItem,
} from '@/lib/types';
import type { StoreSettings } from '@/context/AppContext';
import { orderItemsToCartItems } from './order-to-cart';

/**
 * The order being built on the POS: cart lines plus customer, table, rider,
 * order type, discount, tax and delivery fee, with the actions that change them.
 */
export function usePosOrder(storeSettings: StoreSettings) {
  const getDefaultDeliveryFee = () => Math.max(0, Number(storeSettings.defaultDeliveryFee) || 0);
  const getDefaultTaxRate = () =>
    storeSettings.taxEnabled === 'true' ? Number(storeSettings.taxRate) || 0 : 0;

  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerItem | null>(null);
  const [selectedTable, setSelectedTable] = useState<RestaurantTableItem | null>(null);
  const [selectedRider, setSelectedRider] = useState<RiderItem | null>(null);
  const [deliveryFee, setDeliveryFee] = useState<number>(getDefaultDeliveryFee);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [orderType, setOrderType] = useState<OrderType>('DINE_IN');
  const [tableNo, setTableNo] = useState<string>('');
  const [discount, setDiscount] = useState<number>(0);
  const [discountType, setDiscountType] = useState<DiscountType>('FIXED');
  const [taxRate, setTaxRate] = useState<number>(getDefaultTaxRate);

  // Cart operations
  const addToCart = (item: CartItem) => {
    setCart((prev) => addItemToCart(prev, item));
    toast.success(`Added ${item.productName} to order`);
  };

  const updateQuantity = (cartId: string, delta: number) => {
    setCart((prev) => updateCartItemQuantity(prev, cartId, delta));
  };

  const removeItem = (cartId: string) => {
    setCart((prev) => removeCartItem(prev, cartId));
  };

  const clearCart = () => {
    setCart([]);
    toast.info('Cart cleared');
  };

  const resetOrder = () => {
    setCart([]);
    setSelectedCustomer(null);
    setSelectedTable(null);
    setSelectedRider(null);
    setActiveOrderId(null);
    setTableNo('');
    setDiscount(0);
    setDeliveryFee(getDefaultDeliveryFee());
    setTaxRate(getDefaultTaxRate());
    setOrderType('DINE_IN');
    toast.info('Ready for new order');
  };

  // Table selection from TableSelectorModal
  const selectTable = (table: RestaurantTableItem) => {
    setSelectedTable(table);
    setTableNo(table.name);
    setOrderType('DINE_IN');
    toast.success(`Selected ${table.name}`);
  };

  const removeTable = () => {
    setSelectedTable(null);
    setActiveOrderId(null);
    setTableNo('');
  };

  // Reopen existing unpaid table tab
  const reopenOrder = (table: RestaurantTableItem, activeOrder: OrderRecord) => {
    if (!activeOrder) return;
    setSelectedTable(table);
    setTableNo(table.name);
    setActiveOrderId(activeOrder.id);
    setOrderType('DINE_IN');

    if (activeOrder.customer) {
      setSelectedCustomer(activeOrder.customer);
    }

    if (activeOrder.discount !== undefined) {
      setDiscount(activeOrder.discount);
      setDiscountType(activeOrder.discountType || 'FIXED');
    }

    setCart(orderItemsToCartItems(activeOrder.items));
    toast.success(`Reopened Tab #${activeOrder.invoiceNo} for ${table.name}`);
  };

  return {
    cart,
    selectedCustomer,
    setSelectedCustomer,
    selectedTable,
    selectedRider,
    setSelectedRider,
    deliveryFee,
    setDeliveryFee,
    activeOrderId,
    orderType,
    setOrderType,
    tableNo,
    discount,
    setDiscount,
    discountType,
    setDiscountType,
    taxRate,
    setTaxRate,
    addToCart,
    updateQuantity,
    removeItem,
    clearCart,
    resetOrder,
    selectTable,
    removeTable,
    reopenOrder,
  };
}
