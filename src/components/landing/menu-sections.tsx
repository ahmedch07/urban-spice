import { getPizzaGroupTitle, type PizzaGroupKey } from './menu-utils';
import { ProductGrid } from './product-grid';
import type { Product } from './types';

type SectionHeaderProps = { title: string; titleClassName: string; onBack: () => void };

export function SectionHeader({ title, titleClassName, onBack }: SectionHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h3 className={titleClassName}>{title}</h3>
      <button
        type="button"
        onClick={onBack}
        className="rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-[#4a0a18]"
      >
        Back to menu
      </button>
    </div>
  );
}

type ProductActions = {
  onAdd: (product: Product) => void;
  onCustomize: (product: Product) => void;
};

type PizzaSectionProps = ProductActions & {
  pizzaGroups: Record<PizzaGroupKey, Product[]>;
  onBack: () => void;
};

export function PizzaSection({ pizzaGroups, onAdd, onCustomize, onBack }: PizzaSectionProps) {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Pizza Flavours"
        titleClassName="text-2xl font-black tracking-tight text-[#4a0a18]"
        onBack={onBack}
      />

      {(['special', 'stuffer', 'regular', 'square'] as const).map((group) => {
        const items = pizzaGroups[group];
        if (items.length === 0) return null;

        return (
          <section
            key={group}
            className="rounded-[1.5rem] border border-stone-200 bg-white p-4 shadow-sm"
          >
            <h4 className="mb-4 text-sm font-black uppercase tracking-[0.18em] text-[#a4854f]">
              {getPizzaGroupTitle(group)}
            </h4>
            <ProductGrid products={items} onAdd={onAdd} onCustomize={onCustomize} />
          </section>
        );
      })}

      {pizzaGroups.other.length > 0 && (
        <section className="rounded-[1.5rem] border border-dashed border-amber-300 bg-amber-50 p-4 shadow-sm">
          <h4 className="mb-4 text-sm font-black uppercase tracking-[0.18em] text-[#a4854f]">
            {getPizzaGroupTitle('other')}
          </h4>
          <p className="mb-4 text-xs font-semibold text-amber-800">
            These pizzas need a category mapping in the database.
          </p>
          <ProductGrid products={pizzaGroups.other} onAdd={onAdd} onCustomize={onCustomize} />
        </section>
      )}
    </div>
  );
}

type CategoryProductsSectionProps = ProductActions & {
  title: string;
  products: Product[];
  onBack: () => void;
};

export function CategoryProductsSection({
  title,
  products,
  onAdd,
  onCustomize,
  onBack,
}: CategoryProductsSectionProps) {
  return (
    <div className="space-y-4">
      <SectionHeader
        title={title}
        titleClassName="text-xl font-black tracking-tight text-[#4a0a18]"
        onBack={onBack}
      />
      <ProductGrid products={products} onAdd={onAdd} onCustomize={onCustomize} />
    </div>
  );
}
