'use client';

import { MessageCircle, Phone, ShoppingBag, X } from 'lucide-react';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { formatMoney, getCategoryBucket } from './menu-utils';
import type { Product } from './types';

type CategoryItem = {
  id: string;
  name: string;
  itemCount?: number;
};

type CustomerMenuDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onHome: () => void;
  onCart: () => void;
  categories?: CategoryItem[];
  products?: Product[];
  selectedCategory?: string;
  onSelectCategory?: (id: string) => void;
  storeLogo?: string;
  storeName?: string;
  storePhone?: string;
  whatsappNumber?: string;
  cartCount?: number;
  cartTotal?: number;
};

const DEFAULT_PHONE = '0300-5225898';

/** wa.me needs the number in international form without "+" or a leading 0. */
function toWhatsAppNumber(value: string) {
  const digits = value.replace(/\D/g, '');
  return digits.startsWith('0') ? `92${digits.slice(1)}` : digits;
}

export function CustomerMenuDrawer({
  open,
  onOpenChange,
  onHome,
  onCart,
  categories = [],
  products = [],
  selectedCategory = 'all',
  onSelectCategory,
  storeLogo,
  storeName,
  storePhone,
  whatsappNumber,
  cartCount = 0,
  cartTotal = 0,
}: CustomerMenuDrawerProps) {
  const name = storeName || 'Urban Spice';
  const logo = storeLogo || '/logo.png';
  const phone = storePhone || DEFAULT_PHONE;
  const whatsapp = toWhatsAppNumber(whatsappNumber || phone);

  const visibleCategories = categories.filter((category) => (category.itemCount ?? 0) > 0);
  const totalItems = visibleCategories.reduce(
    (sum, category) => sum + (category.itemCount ?? 0),
    0,
  );

  const coverFor = (categoryId: string) =>
    products.find(
      (product) => product.image && getCategoryBucket(product.category?.name || '') === categoryId,
    )?.image || logo;

  const close = () => onOpenChange(false);
  const select = (id: string) => {
    onSelectCategory?.(id);
    close();
  };

  const rows = [
    { id: 'all', name: 'Full menu', itemCount: totalItems, image: logo },
    ...visibleCategories.map((category) => ({ ...category, image: coverFor(category.id) })),
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        hideClose
        className="flex w-[min(22rem,88vw)] flex-col gap-0 border-r-0 bg-[#fffaf5] p-0 sm:max-w-none"
      >
        {/* Brand */}
        <div className="relative bg-[#4a0a18] px-5 pb-12 pt-6 text-white">
          <SheetClose
            className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-[#d7b56d] hover:text-[#4a0a18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d7b56d]"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </SheetClose>
          <button
            type="button"
            onClick={() => {
              onHome();
              close();
            }}
            className="flex items-center gap-3 rounded-2xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d7b56d]"
          >
            <img
              src={logo}
              alt=""
              className="h-14 w-14 rounded-full object-cover ring-2 ring-[#d7b56d] ring-offset-2 ring-offset-[#4a0a18]"
            />
            <span>
              <SheetTitle className="text-xl font-black leading-tight text-white">
                {name}
              </SheetTitle>
              <SheetDescription className="mt-0.5 text-xs font-medium text-rose-100/70">
                Delivery &amp; takeaway
              </SheetDescription>
            </span>
          </button>
        </div>

        {/* Order summary */}
        <button
          type="button"
          onClick={() => {
            onCart();
            close();
          }}
          className="group relative z-10 mx-4 -mt-8 flex items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-lg shadow-[#4a0a18]/10 ring-1 ring-stone-200/70 transition hover:ring-[#d7b56d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78001b]"
        >
          <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#fff1e6] text-[#78001b]">
            <ShoppingBag className="h-5 w-5" />
            {cartCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#78001b] px-1 text-[10px] font-black text-white">
                {cartCount}
              </span>
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-black text-[#3d0a16]">Your order</span>
            <span className="block truncate text-xs text-stone-500">
              {cartCount > 0
                ? `${cartCount} ${cartCount === 1 ? 'item' : 'items'} · ${formatMoney(cartTotal)}`
                : 'Nothing added yet'}
            </span>
          </span>
          <span className="rounded-full bg-[#4a0a18] px-3 py-1.5 text-xs font-bold text-white transition-colors group-hover:bg-[#78001b]">
            {cartCount > 0 ? 'Checkout' : 'View'}
          </span>
        </button>

        {/* Categories */}
        <nav aria-label="Menu categories" className="mt-5 flex-1 overflow-y-auto px-3 pb-4">
          <p className="px-2 pb-2 text-sm font-black text-[#3d0a16]">Browse the menu</p>
          <ul className="space-y-0.5">
            {rows.map((row) => {
              const isActive = selectedCategory === row.id;
              return (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => select(row.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'relative flex w-full items-center gap-3 rounded-xl py-2 pl-3 pr-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78001b]',
                      isActive ? 'bg-[#f6e6d6]' : 'hover:bg-[#f9efe4]',
                    )}
                  >
                    {isActive && (
                      <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-[#78001b]" />
                    )}
                    <img
                      src={row.image}
                      alt=""
                      loading="lazy"
                      className="h-11 w-11 shrink-0 rounded-lg bg-stone-100 object-cover"
                    />
                    <span
                      className={cn(
                        'flex-1 truncate text-[15px] font-bold',
                        isActive ? 'text-[#78001b]' : 'text-[#3d0a16]',
                      )}
                    >
                      {row.name}
                    </span>
                    <span className="text-xs font-medium tabular-nums text-stone-400">
                      {row.itemCount}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Contact */}
        <div className="grid grid-cols-2 gap-2 border-t border-stone-200/70 bg-white p-4">
          <a
            href={`tel:${phone.replace(/[^0-9+]/g, '')}`}
            className="flex items-center justify-center gap-2 rounded-xl border border-stone-200 py-2.5 text-sm font-bold text-[#3d0a16] transition-colors hover:border-[#4a0a18] hover:bg-[#4a0a18] hover:text-white"
          >
            <Phone className="h-4 w-4" />
            Call
          </a>
          <a
            href={`https://wa.me/${whatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </a>
        </div>
      </SheetContent>
    </Sheet>
  );
}
