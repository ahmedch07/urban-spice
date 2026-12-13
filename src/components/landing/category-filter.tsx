import { cn } from '@/lib/utils';

type CategoryFilterProps = {
  categories: Array<{ id: string; name: string }>;
  selectedCategory: string;
  onSelect: (categoryId: string) => void;
};

export function CategoryFilter({ categories, selectedCategory, onSelect }: CategoryFilterProps) {
  const options = [{ id: 'all', name: 'All menu' }, ...categories];

  return (
    <div
      role="group"
      aria-label="Menu categories"
      // Padding keeps the focus ring and the first chip's edge from being clipped by the scroll area.
      className="-mx-1 mb-6 flex gap-2 overflow-x-auto px-1 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {options.map((category) => {
        const isSelected = selectedCategory === category.id;

        return (
          <button
            key={category.id}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(category.id)}
            className={cn(
              'h-10 shrink-0 rounded-full border px-5 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78001b] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fff8ee]',
              isSelected
                ? 'border-[#78001b] bg-[#78001b] text-white'
                : 'border-stone-200 bg-white text-[#4a0a18] hover:border-[#78001b]/40 hover:bg-[#fff4ec]',
            )}
          >
            {category.name}
          </button>
        );
      })}
    </div>
  );
}
