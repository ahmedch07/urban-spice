import { Menu, Search, ShoppingBag, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type LandingHeaderProps = {
  storeLogo?: string;
  storeName?: string;
  itemCount: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onOpenMenu: () => void;
  onOpenCart: () => void;
};

export function LandingHeader({
  storeLogo,
  storeName,
  itemCount,
  searchQuery,
  onSearchChange,
  onOpenMenu,
  onOpenCart,
}: LandingHeaderProps) {
  return (
    <header className="sticky top-0 z-20 bg-white shadow-sm">
      <div className="bg-[#78001b] px-4 py-2 text-center text-[11px] font-bold tracking-wide text-white sm:text-xs">
        Freshly prepared favourites — order online for delivery or collection.
      </div>
      <div className="mx-auto grid max-w-7xl grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-4 sm:px-6">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="rounded-full text-[#78001b] transition-colors hover:bg-[#4a0a18] hover:text-white focus-visible:ring-2 focus-visible:ring-[#78001b] active:scale-95"
          onClick={onOpenMenu}
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <div className="justify-self-center text-center">
          <img
            className="mx-auto h-12 w-12 rounded-full object-cover sm:h-14 sm:w-14"
            src={storeLogo || '/logo.png'}
            alt={storeName || 'Urban Spice'}
          />
          <p className="mt-1 text-sm font-black uppercase tracking-[0.16em] text-[#7c001c]">
            {storeName || 'Urban Spice'}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onOpenCart}
          className="relative rounded-full text-[#78001b] transition-colors hover:bg-[#4a0a18] hover:text-white focus-visible:ring-2 focus-visible:ring-[#78001b] active:scale-95"
          aria-label="Open cart"
        >
          <ShoppingBag className="h-5 w-5" />
          {itemCount > 0 && (
            <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#78001b] px-1 text-[10px] font-black text-white ring-2 ring-white">
              {itemCount}
            </span>
          )}
        </Button>
      </div>
      <div className="border-t border-stone-100 px-4 py-3">
        <div className="relative mx-auto max-w-xl">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input
            type="search"
            enterKeyHint="search"
            aria-label="Search the menu"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') onSearchChange('');
              if (event.key === 'Enter') event.currentTarget.blur();
            }}
            placeholder="Search pizza, burgers, wings…"
            className="h-10 rounded-full border-stone-200 bg-stone-50 pl-10 pr-10 text-[#3d0a16] placeholder:text-stone-400 focus-visible:border-[#78001b] focus-visible:ring-[#78001b]/20 [&::-webkit-search-cancel-button]:hidden"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-stone-400 transition-colors hover:bg-[#4a0a18] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
