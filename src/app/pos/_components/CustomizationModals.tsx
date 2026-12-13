'use client';

import CustomizationModal from '@/components/POS/CustomizationModal';
import PastaCustomizationModal from '@/components/POS/PastaCustomizationModal';
import DrinkCustomizationModal from '@/components/POS/DrinkCustomizationModal';
import type { CartItem, PizzaConfig, ProductItem } from '@/lib/types';
import type { CustomizationModalsState } from './useCustomizationModals';

const EMPTY_PIZZA_CONFIG: PizzaConfig = { flavors: [], sizes: [], crusts: [], toppings: [] };

interface CustomizationModalsProps {
  modals: CustomizationModalsState;
  pizzaConfig: PizzaConfig | null;
  products: ProductItem[];
  onAddToCart: (item: CartItem) => void;
}

/** Pizza, pasta, sandwich, burger, loaded-fries and drink customizers. */
export default function CustomizationModals({
  modals,
  pizzaConfig,
  products,
  onAddToCart,
}: CustomizationModalsProps) {
  return (
    <>
      <CustomizationModal
        isOpen={modals.isPizzaModalOpen}
        onClose={modals.closePizzaModal}
        onAddToCart={onAddToCart}
        pizzaConfig={pizzaConfig || EMPTY_PIZZA_CONFIG}
        initialCategoryName={modals.modalCategoryName}
        initialFlavorName={modals.modalFlavorName}
      />

      <PastaCustomizationModal
        isOpen={modals.pastaProduct !== null}
        product={modals.pastaProduct}
        onClose={() => modals.setPastaProduct(null)}
        onAddToCart={onAddToCart}
      />

      <PastaCustomizationModal
        isOpen={modals.sandwichProduct !== null}
        product={modals.sandwichProduct}
        title="Customize Sandwich"
        extraToppingPrice={150}
        onClose={() => modals.setSandwichProduct(null)}
        onAddToCart={onAddToCart}
      />

      <PastaCustomizationModal
        isOpen={modals.burgerProduct !== null}
        product={modals.burgerProduct}
        title="Customize Burger"
        extraToppingName="With Cheese"
        extraToppingPrice={100}
        onClose={() => modals.setBurgerProduct(null)}
        onAddToCart={onAddToCart}
      />

      <PastaCustomizationModal
        isOpen={modals.loadedFriesProduct !== null}
        product={modals.loadedFriesProduct}
        title="Customize Loaded Fries"
        extraToppingPrice={150}
        onClose={() => modals.setLoadedFriesProduct(null)}
        onAddToCart={onAddToCart}
      />

      <DrinkCustomizationModal
        isOpen={modals.isDrinkModalOpen}
        products={products}
        onClose={() => modals.setIsDrinkModalOpen(false)}
        onAddToCart={onAddToCart}
      />
    </>
  );
}
