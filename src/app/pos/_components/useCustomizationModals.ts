'use client';

import { useState } from 'react';
import type { ProductItem } from '@/lib/types';

/** Open/closed state for every item customization modal on the POS screen. */
export function useCustomizationModals() {
  const [isPizzaModalOpen, setIsPizzaModalOpen] = useState<boolean>(false);
  const [modalCategoryName, setModalCategoryName] = useState<string>('Urban Special Pizza');
  const [modalFlavorName, setModalFlavorName] = useState<string | undefined>(undefined);
  const [pastaProduct, setPastaProduct] = useState<ProductItem | null>(null);
  const [sandwichProduct, setSandwichProduct] = useState<ProductItem | null>(null);
  const [burgerProduct, setBurgerProduct] = useState<ProductItem | null>(null);
  const [loadedFriesProduct, setLoadedFriesProduct] = useState<ProductItem | null>(null);
  const [isDrinkModalOpen, setIsDrinkModalOpen] = useState(false);

  // Open Pizza Modal with category preselected
  const openPizzaModal = (categoryName: string, flavorName?: string) => {
    setModalCategoryName(categoryName);
    setModalFlavorName(flavorName);
    setIsPizzaModalOpen(true);
  };

  const closeAll = () => {
    setIsPizzaModalOpen(false);
    setPastaProduct(null);
    setSandwichProduct(null);
    setBurgerProduct(null);
    setLoadedFriesProduct(null);
    setIsDrinkModalOpen(false);
  };

  return {
    isPizzaModalOpen,
    modalCategoryName,
    modalFlavorName,
    pastaProduct,
    sandwichProduct,
    burgerProduct,
    loadedFriesProduct,
    isDrinkModalOpen,
    openPizzaModal,
    closePizzaModal: () => setIsPizzaModalOpen(false),
    setPastaProduct,
    setSandwichProduct,
    setBurgerProduct,
    setLoadedFriesProduct,
    setIsDrinkModalOpen,
    closeAll,
  };
}

export type CustomizationModalsState = ReturnType<typeof useCustomizationModals>;
