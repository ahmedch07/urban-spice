'use client';

import { useState } from 'react';
import { ChevronRight, Pizza as PizzaIcon, X } from 'lucide-react';
import {
  CartItem,
  CartItemTopping,
  PizzaConfig,
  PizzaFlavorItem,
  PizzaSizeItem,
  ToppingItem,
} from '@/lib/types';
import { Input } from '@/components/ui/input';
import { pizzaSizeFallbackPrice, pizzaToppingPrice } from '@/lib/order-pricing';
import {
  DEFAULT_PIZZA_CATEGORY,
  filterFlavorsForCategory,
  PIZZA_CATEGORIES,
} from './pizza/pizza-categories';
import { StepLabel } from './pizza/StepLabel';
import { FlavorPicker } from './pizza/FlavorPicker';
import { SizePicker } from './pizza/SizePicker';
import { ToppingPicker } from './pizza/ToppingPicker';
import { PizzaModalFooter } from './pizza/PizzaModalFooter';

// Stable stand-ins so "no data yet" never looks like a changed list.
const NO_SIZES: PizzaSizeItem[] = [];
const NO_FLAVORS: PizzaFlavorItem[] = [];

interface CustomizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (item: CartItem) => void;
  pizzaConfig: PizzaConfig;
  initialCategoryName?: string;
  initialFlavorName?: string;
}

export default function CustomizationModal({
  isOpen,
  onClose,
  onAddToCart,
  pizzaConfig,
  initialCategoryName,
  initialFlavorName,
}: CustomizationModalProps) {
  const { flavors, sizes, toppings } = pizzaConfig;

  // Active Category Filter within Pizza Customizer
  const [activeCategory, setActiveCategory] = useState<string>(DEFAULT_PIZZA_CATEGORY);

  const [selectedFlavor, setSelectedFlavor] = useState<PizzaFlavorItem | null>(null);
  const [selectedSize, setSelectedSize] = useState<PizzaSizeItem | null>(null);
  const [selectedToppings, setSelectedToppings] = useState<CartItemTopping[]>([]);
  const [quantity, setQuantity] = useState<number>(1);
  const [specialInstructions, setSpecialInstructions] = useState<string>('');

  // Set default selections when modal opens or category changes.
  // Adjusted during render (instead of in effects) whenever the inputs change.
  const sizesKey = sizes?.length > 0 ? sizes : NO_SIZES;
  const [openSync, setOpenSync] = useState<{
    isOpen: boolean;
    initialCategoryName?: string;
    sizes: PizzaSizeItem[];
  } | null>(null);
  if (
    openSync === null ||
    openSync.isOpen !== isOpen ||
    openSync.initialCategoryName !== initialCategoryName ||
    openSync.sizes !== sizesKey
  ) {
    setOpenSync({ isOpen, initialCategoryName, sizes: sizesKey });
    if (isOpen) {
      const catName = initialCategoryName || DEFAULT_PIZZA_CATEGORY;
      setActiveCategory(PIZZA_CATEGORIES.includes(catName) ? catName : DEFAULT_PIZZA_CATEGORY);

      // Default Size to Medium or Large
      if (sizes?.length > 0) {
        const medium = sizes.find((s) => s.code === 'M') || sizes[0];
        setSelectedSize(medium);
      }
    }
  }

  // Update selected flavor when category or flavors change
  const flavorsKey = flavors && flavors.length > 0 ? flavors : NO_FLAVORS;
  const [flavorSync, setFlavorSync] = useState<{
    isOpen: boolean;
    activeCategory: string;
    flavors: PizzaFlavorItem[];
    initialFlavorName?: string;
  } | null>(null);
  if (
    flavorSync === null ||
    flavorSync.isOpen !== isOpen ||
    flavorSync.activeCategory !== activeCategory ||
    flavorSync.flavors !== flavorsKey ||
    flavorSync.initialFlavorName !== initialFlavorName
  ) {
    setFlavorSync({ isOpen, activeCategory, flavors: flavorsKey, initialFlavorName });
    if (isOpen && flavors && flavors.length > 0) {
      const filtered = filterFlavorsForCategory(flavors, activeCategory);
      if (filtered.length > 0) {
        if (initialFlavorName) {
          const match = filtered.find((f) =>
            f.name.toLowerCase().includes(initialFlavorName.toLowerCase()),
          );
          setSelectedFlavor(match || filtered[0]);
        } else {
          setSelectedFlavor(filtered[0]);
        }
      } else {
        setSelectedFlavor(flavors[0]);
      }
    }
  }

  if (!isOpen || !selectedFlavor || !selectedSize) return null;

  // Filter flavors displayed based on activeCategory
  const availableFlavors = filterFlavorsForCategory(flavors, activeCategory);

  // Calculate Base Price from flavor-size matrix
  const flavorPriceObj = selectedFlavor.flavorPrices?.find((fp) => fp.sizeId === selectedSize.id);
  const basePrice = flavorPriceObj
    ? flavorPriceObj.price
    : pizzaSizeFallbackPrice(selectedSize.code);

  // Calculate Toppings Extra Cost with dynamic size pricing
  const toppingsPrice = selectedToppings.reduce(
    (sum, t) => sum + pizzaToppingPrice(t.name, selectedSize?.code),
    0,
  );

  // Calculate Unit Total
  const unitPrice = basePrice + toppingsPrice;
  const totalPrice = unitPrice * quantity;

  const toggleTopping = (topping: ToppingItem) => {
    const exists = selectedToppings.some((t) => t.toppingId === topping.id);
    setSelectedToppings(
      exists
        ? selectedToppings.filter((t) => t.toppingId !== topping.id)
        : [
            ...selectedToppings,
            {
              toppingId: topping.id,
              name: topping.name,
              price: pizzaToppingPrice(topping.name, selectedSize.code),
            },
          ],
    );
  };

  const handleAdd = () => {
    const finalToppings = selectedToppings.map((t) => ({
      ...t,
      price: pizzaToppingPrice(t.name, selectedSize?.code),
    }));

    const flavorName = selectedFlavor.name || '';
    const cleanProductName = flavorName || activeCategory;

    const cartItem: CartItem = {
      cartId: `${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      productId: selectedFlavor.id || 'custom-pizza',
      productName: cleanProductName,
      isPizza: true,
      flavorId: selectedFlavor.id,
      flavorName: selectedFlavor.name,
      sizeId: selectedSize.id,
      sizeName: selectedSize.name,
      toppings: finalToppings,
      specialInstructions,
      unitPrice,
      quantity,
      itemDiscount: 0,
      totalPrice,
    };

    onAddToCart(cartItem);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-fadeIn select-none overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl sm:rounded-3xl w-full max-w-3xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="p-3.5 sm:p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/95 shrink-0">
          <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0 pr-2">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30 shrink-0">
              <PizzaIcon className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-100 truncate">
                Pizza Configuration Panel
              </h2>
              <p className="flex items-center gap-1 text-[10px] sm:text-xs text-amber-400 font-semibold truncate">
                {['Category', 'Flavor', 'Size', 'Extras'].map((step, index) => (
                  <span key={step} className="flex items-center gap-1">
                    {index > 0 && <ChevronRight className="h-3 w-3" aria-hidden="true" />}
                    {step}
                  </span>
                ))}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 sm:p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-xl transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4 sm:space-y-5">
          {/* STEP 1: PIZZA CATEGORY SELECTOR */}
          <div>
            <StepLabel>1. Select Pizza Category / Type</StepLabel>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
              {PIZZA_CATEGORIES.map((catName) => {
                const isSelected = activeCategory === catName;
                return (
                  <button
                    key={catName}
                    onClick={() => setActiveCategory(catName)}
                    className={`py-2 sm:py-2.5 px-2 sm:px-3 rounded-xl border text-xs font-extrabold transition-all text-center truncate ${
                      isSelected
                        ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/20 scale-[1.02]'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {catName}
                  </button>
                );
              })}
            </div>
          </div>

          <FlavorPicker
            category={activeCategory}
            flavors={availableFlavors}
            selected={selectedFlavor}
            sizeId={selectedSize.id}
            onSelect={setSelectedFlavor}
          />
          <SizePicker
            sizes={sizes}
            flavor={selectedFlavor}
            selected={selectedSize}
            onSelect={setSelectedSize}
          />
          <ToppingPicker
            toppings={toppings}
            size={selectedSize}
            selected={selectedToppings}
            onToggle={toggleTopping}
          />

          {/* Special Instructions */}
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
              Special Instructions / Notes
            </label>
            <Input
              type="text"
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              placeholder='e.g. "Less spicy", "Extra cheese", "No onions"'
              className="h-auto p-2.5 font-sans text-slate-200"
            />
          </div>
        </div>

        <PizzaModalFooter
          quantity={quantity}
          totalPrice={totalPrice}
          onQuantityChange={setQuantity}
          onAdd={handleAdd}
        />
      </div>
    </div>
  );
}
