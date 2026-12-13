'use client';

export const dynamic = 'force-dynamic';

import { useState, useMemo } from 'react';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import ProductGrid from '@/components/POS/ProductGrid';
import CartSidebar from '@/components/POS/CartSidebar';
import CustomerModal from '@/components/POS/CustomerModal';
import TableSelectorModal from '@/components/POS/TableSelectorModal';
import PaymentModal from '@/components/POS/PaymentModal';
import ThermalReceiptModal from '@/components/POS/ThermalReceiptModal';
import {
  calculateCartSubtotal,
  calculateCartTotals,
  countCartUnits,
} from '@/components/POS/cart-math';
import { toast } from '@/components/ui/sonner';
import { CartItem, OrderRecord, ProductItem } from '@/lib/types';
import { useApp } from '@/context/AppContext';
import { displayProductName } from '@/lib/utils';
import { filterPosProducts } from './_components/filter-pos-products';
import { usePosOrder } from './_components/usePosOrder';
import { usePosShortcuts } from './_components/usePosShortcuts';
import { useCustomizationModals } from './_components/useCustomizationModals';
import { sendOrderToKitchen } from './_components/send-to-kitchen';
import CustomizationModals from './_components/CustomizationModals';
import TableQuickBar from './_components/TableQuickBar';
import MobileCartBar from './_components/MobileCartBar';

/** A one-unit cart line for a product that needs no customization. */
function simpleCartItem(cartId: string, product: ProductItem, productName: string): CartItem {
  return {
    cartId,
    productId: product.id,
    productName,
    isPizza: false,
    toppings: [],
    unitPrice: product.basePrice,
    quantity: 1,
    itemDiscount: 0,
    totalPrice: product.basePrice,
  };
}

export default function POSPage() {
  const {
    currentUser,
    categories,
    products: globalProducts,
    pizzaConfig,
    tables,
    storeSettings,
    refreshTables,
    refreshOrders,
  } = useApp();

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Filter products instantaneously in memory
  const products = useMemo(
    () => filterPosProducts(globalProducts, selectedCategory, searchQuery),
    [globalProducts, selectedCategory, searchQuery],
  );

  // Cart, Customer, Table, Rider & Order Config
  const order = usePosOrder(storeSettings);
  const { cart, selectedCustomer, selectedTable, activeOrderId, orderType, tableNo } = order;
  const [isSavingOpenOrder, setIsSavingOpenOrder] = useState<boolean>(false);

  // Modals visibility
  const itemModals = useCustomizationModals();
  const [isTableModalOpen, setIsTableModalOpen] = useState<boolean>(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState<boolean>(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState<boolean>(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState<boolean>(false);
  const [completedOrder, setCompletedOrder] = useState<OrderRecord | null>(null);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState<boolean>(false);

  // Keyboard shortcuts (F2 / F4 / F8 / Esc) and navbar shortcut events
  usePosShortcuts({
    onNewOrder: order.resetOrder,
    onCheckout: () => {
      if (cart.length > 0) setIsPaymentModalOpen(true);
    },
    onEscape: () => {
      itemModals.closeAll();
      setIsCustomerModalOpen(false);
      setIsTableModalOpen(false);
      setIsPaymentModalOpen(false);
      setIsReceiptModalOpen(false);
    },
  });

  // Send to Kitchen (Hold Tab)
  const handleSendToKitchen = async () => {
    if (cart.length === 0) {
      toast.error('Cannot send empty cart to kitchen');
      return;
    }

    if (orderType === 'DINE_IN' && !selectedTable && !tableNo) {
      setIsTableModalOpen(true);
      toast.error('Please assign a table for Dine-In order');
      return;
    }

    setIsSavingOpenOrder(true);

    try {
      const sent = await sendOrderToKitchen({
        activeOrderId,
        cart,
        selectedTable,
        selectedCustomer,
        tableNo,
        orderType,
        discount: order.discount,
        discountType: order.discountType,
        taxRate: order.taxRate,
      });
      if (!sent) return;

      await refreshTables();
      await refreshOrders();
      order.resetOrder();
    } catch (error) {
      console.error('Send to kitchen failed', error);
      toast.error('Network error sending order to kitchen');
    } finally {
      setIsSavingOpenOrder(false);
    }
  };

  const handleOrderCompleted = (paidOrder: OrderRecord) => {
    setCompletedOrder(paidOrder);
    setIsPaymentModalOpen(false);
    setIsReceiptModalOpen(true);
    refreshTables();
    refreshOrders();
  };

  // Subtotal for modal & calculations
  const subtotal = calculateCartSubtotal(cart);
  const totalCartItems = countCartUnits(cart);
  const { grandTotal } = calculateCartTotals({
    subtotal,
    discount: order.discount,
    discountType: order.discountType,
    taxRate: order.taxRate,
    orderType,
    deliveryFee: order.deliveryFee,
  });

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
      {/* Sidebar */}
      <Sidebar
        userRole={currentUser?.role}
        userName={currentUser?.name}
        userEmail={currentUser?.email}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Navbar */}
        <Navbar title="Point of Sale (POS) & Restaurant Billing" />

        {/* Top Table Selector Quick Access Bar */}
        <TableQuickBar
          tables={tables}
          selectedTable={selectedTable}
          activeOrderId={activeOrderId}
          onOpenTableModal={() => setIsTableModalOpen(true)}
        />

        {/* POS Workstation split */}
        <div className="flex-1 flex overflow-hidden relative">
          {/* Left: Products & Categories */}
          <ProductGrid
            categories={categories}
            products={products}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectProduct={(p: ProductItem) =>
              order.addToCart(
                simpleCartItem(
                  `prod_${p.id}_${Math.random().toString(36).substring(2, 7)}`,
                  p,
                  displayProductName(p.name),
                ),
              )
            }
            onConfigurePasta={itemModals.setPastaProduct}
            onConfigureSandwich={itemModals.setSandwichProduct}
            onConfigureBurger={itemModals.setBurgerProduct}
            onConfigureLoadedFries={itemModals.setLoadedFriesProduct}
            onAddDipSauce={() => {
              const dip = globalProducts.find(
                (p) => p.name.toLowerCase().includes('dip') || p.SKU === 'TOP-DIP',
              );
              if (dip) {
                order.addToCart(
                  simpleCartItem(
                    `dip_${Math.random().toString(36).substring(2, 7)}`,
                    dip,
                    dip.name,
                  ),
                );
              } else {
                toast.info('Dip sauce not found in catalog');
              }
            }}
            onConfigureDrinks={() => itemModals.setIsDrinkModalOpen(true)}
            onOpenPizzaModalWithCategory={itemModals.openPizzaModal}
          />

          {/* Right: Cart Sidebar */}
          <CartSidebar
            cart={cart}
            onUpdateQuantity={order.updateQuantity}
            onRemoveItem={order.removeItem}
            onClearCart={order.clearCart}
            selectedCustomer={selectedCustomer}
            onOpenCustomerModal={() => setIsCustomerModalOpen(true)}
            onRemoveCustomer={() => order.setSelectedCustomer(null)}
            selectedTable={selectedTable}
            onOpenTableModal={() => setIsTableModalOpen(true)}
            onRemoveTable={order.removeTable}
            selectedRider={order.selectedRider}
            onSelectRider={order.setSelectedRider}
            deliveryFee={order.deliveryFee}
            onDeliveryFeeChange={order.setDeliveryFee}
            activeOrderId={activeOrderId}
            orderType={orderType}
            onOrderTypeChange={order.setOrderType}
            discount={order.discount}
            onDiscountChange={order.setDiscount}
            discountType={order.discountType}
            onDiscountTypeChange={order.setDiscountType}
            taxRate={order.taxRate}
            onTaxRateChange={order.setTaxRate}
            onSendToKitchen={handleSendToKitchen}
            onCheckout={() => {
              setIsMobileCartOpen(false);
              setIsPaymentModalOpen(true);
            }}
            isSavingOpenOrder={isSavingOpenOrder}
            isMobileOpen={isMobileCartOpen}
            onCloseMobile={() => setIsMobileCartOpen(false)}
          />
        </div>

        {/* Mobile Floating Cart Summary Bar */}
        {cart.length > 0 && (
          <MobileCartBar
            totalCartItems={totalCartItems}
            grandTotal={grandTotal}
            onOpenCart={() => setIsMobileCartOpen(true)}
          />
        )}
      </div>

      {/* Modals */}
      <TableSelectorModal
        isOpen={isTableModalOpen}
        onClose={() => setIsTableModalOpen(false)}
        tables={tables}
        selectedTableId={selectedTable?.id}
        onSelectTable={order.selectTable}
        onReopenOrder={order.reopenOrder}
        onRefreshTables={refreshTables}
      />

      <CustomizationModals
        modals={itemModals}
        pizzaConfig={pizzaConfig}
        products={globalProducts}
        onAddToCart={order.addToCart}
      />

      <CustomerModal
        isOpen={isCustomerModalOpen}
        onClose={() => setIsCustomerModalOpen(false)}
        onSelectCustomer={order.setSelectedCustomer}
      />

      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        cart={cart}
        selectedCustomer={selectedCustomer}
        selectedTable={selectedTable}
        selectedRider={order.selectedRider}
        deliveryFee={order.deliveryFee}
        activeOrderId={activeOrderId}
        orderType={orderType}
        tableNo={selectedTable?.name || tableNo}
        subtotal={subtotal}
        discount={order.discount}
        discountType={order.discountType}
        taxRate={order.taxRate}
        onOrderCompleted={handleOrderCompleted}
      />

      <ThermalReceiptModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        order={completedOrder}
        onNewOrder={order.resetOrder}
      />
    </div>
  );
}
