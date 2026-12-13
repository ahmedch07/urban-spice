'use client';

import { useMemo, useState } from 'react';
import { AddToCartDialog } from './add-to-cart-dialog';
import { CartDrawer } from './cart-drawer';
import { CategoryCards } from './category-cards';
import { CategoryFilter } from './category-filter';
import { CustomerMenuDrawer } from './customer-menu-drawer';
import { DrinksSection, drinkCartKey } from './drinks-section';
import { LandingFooter } from './landing-footer';
import { LandingHeader } from './landing-header';
import { MenuHero } from './menu-hero';
import { CategoryProductsSection, PizzaSection } from './menu-sections';
import {
  categorySequence,
  emptyPizzaConfiguration,
  filterMenuProducts,
  getCategoryBucket,
  getConfiguredPrice,
  getDrinkLabel,
  getDrinkSizeLabel,
  getPosExtraTopping,
  groupDrinks,
  groupPizzas,
  sortPizzaFlavors,
  withFlavorDetails,
  type PizzaConfiguration,
} from './menu-utils';
import { OrderSuccessDialog } from './order-success-dialog';
import { ProductDetailDialog } from './product-detail-dialog';
import { SearchResults } from './search-results';
import type { MenuData, Product } from './types';
import { useCart, useCheckout } from './use-cart-checkout';
import { useLiveMenu } from './use-landing-storage';
import { useMenuSearch } from './use-menu-search';

type PendingCartItem = { product: Product; configuration: PizzaConfiguration };

type LandingProps = { initialMenu?: MenuData };

export function Landing({ initialMenu }: LandingProps) {
  const [message, setMessage] = useState('');
  const menu = useLiveMenu(initialMenu, setMessage);
  const { cart, setCart, addCartLine, changeQuantity, removeItem, subtotal, itemCount } = useCart();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [isCustomerMenuOpen, setIsCustomerMenuOpen] = useState(false);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [pizza, setPizza] = useState<Product>();
  const [pendingCartItem, setPendingCartItem] = useState<PendingCartItem>();
  const [pizzaConfiguration, setPizzaConfiguration] =
    useState<PizzaConfiguration>(emptyPizzaConfiguration);
  const checkout = useCheckout({
    menu,
    cart,
    subtotal,
    setMessage,
    onPlaced: () => {
      setCart([]);
      setIsCheckoutOpen(false);
      setIsCartOpen(false);
    },
  });

  const products = useMemo(
    () => filterMenuProducts(menu, '', selectedCategory),
    [menu, selectedCategory],
  );

  const mainCategoryCards = categorySequence.map((category) => ({
    ...category,
    itemCount: (menu?.products ?? []).filter(
      (product) => getCategoryBucket(product.category?.name || '') === category.id,
    ).length,
  }));

  const search = useMenuSearch(searchQuery);
  const isSearching = search.status !== 'idle';
  const searchProducts = useMemo(
    () =>
      search.status === 'done'
        ? search.results.map((product) => withFlavorDetails(product, menu))
        : [],
    [search, menu],
  );

  const pizzaGroups = useMemo(() => groupPizzas(menu), [menu]);
  const drinksByGroup = useMemo(() => groupDrinks(menu), [menu]);

  function addDrinkToCart(drinkKey: string, product: Product) {
    const sizeLabel = getDrinkSizeLabel(product.name, drinkKey);
    const key = drinkCartKey(drinkKey, product.id);

    addCartLine(key, 1, () => ({
      key,
      productId: product.id,
      name: `${getDrinkLabel(drinkKey)}${sizeLabel ? ` - ${sizeLabel}` : ''}`,
      price: product.basePrice,
      quantity: 1,
      toppingIds: [],
    }));
  }

  function drinkQuantityInCart(key: string) {
    return cart.find((item) => item.key === key)?.quantity ?? 0;
  }

  function requestAddToCart(
    product: Product,
    configuration: PizzaConfiguration = emptyPizzaConfiguration,
  ) {
    setPendingCartItem({ product, configuration });
    setPizza(undefined);
  }

  function addProduct(
    product: Product,
    configuration: PizzaConfiguration,
    includeExtraTopping = false,
  ) {
    if (!menu) return;
    const posExtraTopping = includeExtraTopping ? getPosExtraTopping(product) : undefined;
    const price = getConfiguredPrice(menu, product, configuration, posExtraTopping?.price || 0);
    const key = `${product.id}-${configuration.flavorId}-${configuration.sizeId}-${configuration.crustId}-${configuration.toppingIds.join(',')}-${posExtraTopping ? 'extra' : 'standard'}`;

    addCartLine(key, 1, () => ({
      key,
      productId: product.id,
      name: product.name,
      price,
      quantity: 1,
      ...configuration,
      ...(posExtraTopping ? { extraTopping: true } : {}),
    }));
    setPendingCartItem(undefined);
  }

  function openPizzaCustomization(product: Product) {
    if (!menu) return;
    const matchedFlavor =
      menu.flavors.find((flavor) => flavor.name.toLowerCase() === product.name.toLowerCase()) ??
      sortPizzaFlavors(menu.flavors)[0];

    setPizza(product);
    setPizzaConfiguration({
      flavorId: matchedFlavor?.id || '',
      sizeId: menu.sizes[0]?.id || '',
      crustId: '',
      toppingIds: [],
    });
  }

  if (!menu)
    return (
      <main className="grid min-h-screen place-items-center bg-[#fff9f0] p-6 text-center text-orange-600">
        {message || 'Loading Urban Spice…'}
      </main>
    );

  const backToMenu = () => setSelectedCategory('all');

  return (
    <main className="min-h-screen bg-[#fff9f0] text-[#32170e]">
      <LandingHeader
        storeLogo={menu.settings.storeLogo}
        storeName={menu.settings.storeName}
        itemCount={itemCount}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenMenu={() => setIsCustomerMenuOpen(true)}
        onOpenCart={() => setIsCartOpen(true)}
      />
      <section id="explore-menu" className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10">
        {isSearching ? (
          <SearchResults
            state={search}
            products={searchProducts}
            onAdd={requestAddToCart}
            onCustomize={openPizzaCustomization}
            onClear={() => setSearchQuery('')}
          />
        ) : (
          <>
            <MenuHero />
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#a4854f]">
                  Pick your favourites
                </p>
                <h2 className="mt-1 text-2xl font-black tracking-tight text-[#4a0a18]">
                  Explore the menu
                </h2>
              </div>
            </div>
            <CategoryFilter
              categories={mainCategoryCards.map(({ id, name }) => ({ id, name }))}
              selectedCategory={selectedCategory}
              onSelect={setSelectedCategory}
            />
            {selectedCategory === 'all' ? (
              <CategoryCards
                categories={mainCategoryCards}
                products={menu.products}
                flavors={menu.flavors}
                onSelect={setSelectedCategory}
              />
            ) : selectedCategory === 'beverages' ? (
              <DrinksSection
                drinksByGroup={drinksByGroup}
                quantityInCart={drinkQuantityInCart}
                onBack={backToMenu}
                onAdd={addDrinkToCart}
                onChangeQuantity={changeQuantity}
              />
            ) : selectedCategory === 'pizza' ? (
              <PizzaSection
                pizzaGroups={pizzaGroups}
                onAdd={requestAddToCart}
                onCustomize={openPizzaCustomization}
                onBack={backToMenu}
              />
            ) : (
              <CategoryProductsSection
                title={
                  categorySequence.find((category) => category.id === selectedCategory)?.name ||
                  'Menu'
                }
                products={products}
                onAdd={requestAddToCart}
                onCustomize={openPizzaCustomization}
                onBack={backToMenu}
              />
            )}
          </>
        )}
      </section>
      <LandingFooter
        storeName={menu.settings.storeName}
        storeLogo={menu.settings.storeLogo}
        storePhone={menu.settings.storePhone}
        whatsappNumber={menu.settings.whatsappNumber}
      />
      <CustomerMenuDrawer
        open={isCustomerMenuOpen}
        onOpenChange={setIsCustomerMenuOpen}
        onHome={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onCart={() => setIsCartOpen(true)}
        categories={mainCategoryCards}
        products={menu.products}
        selectedCategory={selectedCategory}
        storeLogo={menu.settings.storeLogo}
        storeName={menu.settings.storeName}
        storePhone={menu.settings.storePhone}
        whatsappNumber={menu.settings.whatsappNumber}
        cartCount={itemCount}
        cartTotal={subtotal}
        onSelectCategory={(catId) => {
          setSelectedCategory(catId);
          setTimeout(() => {
            document.getElementById('explore-menu')?.scrollIntoView({ behavior: 'smooth' });
          }, 50);
        }}
      />

      {pizza && (
        <ProductDetailDialog
          product={pizza}
          menu={menu}
          {...pizzaConfiguration}
          onSizeChange={(sizeId) => setPizzaConfiguration((current) => ({ ...current, sizeId }))}
          onCrustChange={(crustId) => setPizzaConfiguration((current) => ({ ...current, crustId }))}
          onToggleTopping={(toppingId) =>
            setPizzaConfiguration((current) => ({
              ...current,
              toppingIds: current.toppingIds.includes(toppingId)
                ? current.toppingIds.filter((id) => id !== toppingId)
                : [...current.toppingIds, toppingId],
            }))
          }
          onAdd={() => requestAddToCart(pizza, pizzaConfiguration)}
          onClose={() => setPizza(undefined)}
        />
      )}
      {pendingCartItem && (
        <AddToCartDialog
          product={pendingCartItem.product}
          extraTopping={getPosExtraTopping(pendingCartItem.product)}
          onConfirm={(includeExtraTopping) =>
            addProduct(pendingCartItem.product, pendingCartItem.configuration, includeExtraTopping)
          }
          onCancel={() => setPendingCartItem(undefined)}
        />
      )}
      <CartDrawer
        open={isCartOpen}
        menu={menu}
        cart={cart}
        checkout={isCheckoutOpen}
        subtotal={subtotal}
        deliveryFee={checkout.deliveryFee}
        customer={checkout.customer}
        orderType={checkout.orderType}
        paymentMethod={checkout.paymentMethod}
        message={message}
        placing={checkout.placing}
        onClose={() => {
          setIsCartOpen(false);
          setIsCheckoutOpen(false);
        }}
        onCheckout={() => setIsCheckoutOpen(true)}
        onBackToCart={() => setIsCheckoutOpen(false)}
        onChangeQuantity={changeQuantity}
        onRemove={removeItem}
        onCustomerChange={checkout.setCustomer}
        onOrderTypeChange={checkout.setOrderType}
        onPaymentMethodChange={checkout.setPaymentMethod}
        onPlaceOrder={checkout.placeOrder}
      />
      {checkout.successOrder && (
        <OrderSuccessDialog order={checkout.successOrder} onClose={checkout.clearSuccessOrder} />
      )}
    </main>
  );
}
