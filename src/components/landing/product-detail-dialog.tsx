import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { pizzaSizeFallbackPrice, pizzaToppingPrice } from '@/lib/order-pricing';
import { cn } from '@/lib/utils';
import { ProductImage } from './product-image';
import type { MenuData, Product } from './types';

const formatMoney = (value: number) => `Rs. ${Math.round(value).toLocaleString()}`;

type ProductDetailDialogProps = {
  product: Product;
  menu: MenuData;
  flavorId: string;
  sizeId: string;
  crustId: string;
  toppingIds: string[];
  onSizeChange: (value: string) => void;
  onCrustChange: (value: string) => void;
  onToggleTopping: (id: string) => void;
  onAdd: () => void;
  onClose: () => void;
};

export function ProductDetailDialog({
  product,
  menu,
  flavorId,
  sizeId,
  crustId,
  toppingIds,
  onSizeChange,
  onCrustChange,
  onToggleTopping,
  onAdd,
  onClose,
}: ProductDetailDialogProps) {
  const hasPizzaOptions = product.isPizza || menu.flavors.length > 0;
  const selectedFlavor = menu.flavors.find((flavor) => flavor.id === flavorId);
  const selectedSizeCode = menu.sizes.find((size) => size.id === sizeId)?.code;
  const sizeOptions =
    menu.sizes.length > 0
      ? menu.sizes
      : [
          { id: 'small', name: 'Small' },
          { id: 'medium', name: 'Medium' },
          { id: 'large', name: 'Large' },
        ];

  const photo = selectedFlavor?.image || product.image;

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-[#3d0a16]/50 p-0 sm:place-items-center sm:p-4">
      <section className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-[#fff8ee] text-[#4a0a18] shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#4a0a18]/10 px-6 py-5">
          <div className="flex items-center gap-4">
            {photo && (
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                <ProductImage src={photo} alt={product.name} compact />
              </div>
            )}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#a4854f]">
                {product.category?.name || 'Urban Spice'}
              </p>
              <h2 className="mt-1 text-2xl font-black tracking-tight">{product.name}</h2>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 rounded-full text-[#4a0a18] hover:bg-[#78001b]/10 hover:text-[#78001b] focus-visible:ring-2 focus-visible:ring-[#78001b]"
            onClick={onClose}
            aria-label="Close product details"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <p className="text-sm leading-6 text-stone-600">
            {product.description || 'Freshly prepared and packed with rich flavor.'}
          </p>

          {hasPizzaOptions && (
            <>
              <OptionSection title="Size">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {sizeOptions.map((size) => {
                    const selected = sizeId === size.id;
                    return (
                      <button
                        key={size.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onSizeChange(size.id)}
                        className={cn(
                          'rounded-xl border px-3 py-3 text-center transition-colors',
                          selected
                            ? 'border-[#78001b] bg-[#78001b] text-white'
                            : 'border-stone-200 bg-white hover:border-[#78001b]/40',
                        )}
                      >
                        <span className="block text-sm font-bold">{size.name}</span>
                        <span
                          className={cn(
                            'mt-0.5 block text-xs',
                            selected ? 'text-white/80' : 'text-stone-500',
                          )}
                        >
                          {formatMoney(
                            selectedFlavor?.flavorPrices.find((price) => price.sizeId === size.id)
                              ?.price ?? pizzaSizeFallbackPrice(size.code),
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </OptionSection>

              <OptionSection title="Crust">
                <div className="divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200 bg-white">
                  <OptionRow
                    kind="radio"
                    selected={crustId === ''}
                    label="Regular"
                    onClick={() => onCrustChange('')}
                  />
                  {menu.crusts.map((crust) => (
                    <OptionRow
                      key={crust.id}
                      kind="radio"
                      selected={crustId === crust.id}
                      label={crust.name}
                      price={crust.additionalPrice}
                      onClick={() => onCrustChange(crust.id)}
                    />
                  ))}
                </div>
              </OptionSection>
            </>
          )}

          {menu.toppings.length > 0 && (
            <OptionSection title="Extra toppings">
              <div className="divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200 bg-white">
                {menu.toppings.map((topping) => (
                  <OptionRow
                    key={topping.id}
                    kind="check"
                    selected={toppingIds.includes(topping.id)}
                    label={topping.name}
                    price={pizzaToppingPrice(topping.name, selectedSizeCode)}
                    onClick={() => onToggleTopping(topping.id)}
                  />
                ))}
              </div>
            </OptionSection>
          )}
        </div>

        <div className="border-t border-[#4a0a18]/10 px-6 py-4">
          <Button
            type="button"
            size="lg"
            className="h-12 w-full rounded-xl bg-[#78001b] text-base font-bold text-white hover:bg-[#5c0014]"
            onClick={onAdd}
          >
            Add to bill
          </Button>
        </div>
      </section>
    </div>
  );
}

function OptionSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-6">
      <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#a4854f]">
        {title}
      </h3>
      {children}
    </div>
  );
}

type OptionRowProps = {
  kind: 'radio' | 'check';
  selected: boolean;
  label: string;
  price?: number;
  onClick: () => void;
};

/** One crust or topping choice: indicator, name, and the extra price when there is one. */
function OptionRow({ kind, selected, label, price, onClick }: OptionRowProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition-colors hover:bg-[#fff8ee]"
    >
      <span
        aria-hidden
        className={cn(
          'grid h-5 w-5 shrink-0 place-items-center border-2 transition-colors',
          kind === 'radio' ? 'rounded-full' : 'rounded',
          selected ? 'border-[#78001b] bg-[#78001b] text-white' : 'border-stone-300 bg-white',
        )}
      >
        {selected &&
          (kind === 'radio' ? (
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
          ) : (
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
          ))}
      </span>
      <span className={cn('flex-1', selected ? 'font-bold' : 'font-medium')}>{label}</span>
      {price ? <span className="text-stone-500">+{formatMoney(price)}</span> : null}
    </button>
  );
}
