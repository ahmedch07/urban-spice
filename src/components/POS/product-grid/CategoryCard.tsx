import type { DisplayCard } from './category-cards';

function actionLabel(card: DisplayCard) {
  if (card.isPizza || card.id === 'cat-beverages') return 'Configure →';
  if (card.directProductName || card.id === 'cat-dip-sauce') return '+ Add to Bill';
  return 'View Items →';
}

/** One big category card on the POS home screen. */
export function CategoryCard({ card, onOpen }: { card: DisplayCard; onOpen: () => void }) {
  return (
    <div
      onClick={onOpen}
      className={`group bg-gradient-to-br ${card.gradient} rounded-2xl p-4 cursor-pointer shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 border border-white/10 flex flex-col justify-between select-none relative overflow-hidden`}
    >
      <div className="flex items-start justify-between">
        <div className="w-12 h-12 rounded-xl bg-slate-950/40 text-white text-2xl flex items-center justify-center backdrop-blur shadow-inner">
          {card.image ? (
            <img src={card.image} alt={card.name} className="w-full h-full object-cover" />
          ) : (
            <card.icon className="h-6 w-6" aria-hidden="true" />
          )}
        </div>
        <span className="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase bg-slate-950/60 text-white backdrop-blur border border-white/20">
          {card.badge}
        </span>
      </div>

      <div className="my-4">
        <h3 className="text-lg font-black text-white tracking-tight leading-snug group-hover:translate-x-1 transition-transform">
          {card.name}
        </h3>
        <p className="text-xs text-white/80 line-clamp-2 mt-1 font-medium leading-relaxed">
          {card.desc}
        </p>
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-white/20">
        <div>
          <span className="text-[10px] text-white/70 uppercase font-semibold block">
            Starting From
          </span>
          <span className="text-sm font-black text-white font-mono">{card.fromPrice}</span>
        </div>
        <button className="px-3 py-1.5 bg-slate-950/80 text-white font-extrabold text-xs rounded-xl shadow group-hover:bg-slate-950 group-hover:scale-105 transition-all">
          {actionLabel(card)}
        </button>
      </div>
    </div>
  );
}
