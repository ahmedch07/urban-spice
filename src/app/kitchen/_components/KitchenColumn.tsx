import type { LucideIcon } from 'lucide-react';
import { CheckCircle2, ChevronRight, Clock, Flame } from 'lucide-react';
import { formatShortTime } from '@/lib/utils';
import type { OrderRecord, OrderStatus } from '@/lib/types';

/* One column of the kitchen board (Pending → Preparing → Ready) and its order cards. */

type KitchenStage = 'pending' | 'preparing' | 'ready';

interface StageStyle {
  title: string;
  icon: LucideIcon;
  empty: string;
  /** Status the card's button moves the order to. */
  next: OrderStatus;
  action: string;
  actionIcon: LucideIcon;
  /** Ready orders only list what to hand over, not toppings and notes. */
  compact: boolean;
  titleClass: string;
  countClass: string;
  cardClass: string;
  invoiceClass: string;
  buttonClass: string;
}

const KITCHEN_STAGES: Record<KitchenStage, StageStyle> = {
  pending: {
    title: 'Pending New Orders',
    icon: Clock,
    empty: 'No pending orders in queue',
    next: 'PREPARING',
    action: 'Start Preparing',
    actionIcon: ChevronRight,
    compact: false,
    titleClass: 'text-blue-400',
    countClass: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    cardClass: 'border-blue-500/30 hover:border-blue-500/60',
    invoiceClass: 'text-amber-400',
    buttonClass: 'bg-blue-600 hover:bg-blue-500 text-white',
  },
  preparing: {
    title: 'Cooking / In Oven',
    icon: Flame,
    empty: 'No orders being prepared',
    next: 'READY',
    action: 'Mark Ready for Pickup',
    actionIcon: ChevronRight,
    compact: false,
    titleClass: 'text-amber-400',
    countClass: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
    cardClass: 'border-amber-500/40 hover:border-amber-500/70',
    invoiceClass: 'text-amber-400',
    buttonClass: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
  },
  ready: {
    title: 'Ready for Dispatch',
    icon: CheckCircle2,
    empty: 'No ready orders',
    next: 'COMPLETED',
    action: 'Complete & Dispatch',
    actionIcon: CheckCircle2,
    compact: true,
    titleClass: 'text-emerald-400',
    countClass: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
    cardClass: 'border-emerald-500/40 hover:border-emerald-500/70',
    invoiceClass: 'text-emerald-400',
    buttonClass: 'bg-emerald-600 hover:bg-emerald-500 text-white',
  },
};

interface KitchenOrderCardProps {
  order: OrderRecord;
  stage: StageStyle;
  busy: boolean;
  onAdvance: () => void;
}

function KitchenOrderCard({ order, stage, busy, onAdvance }: KitchenOrderCardProps) {
  const ActionIcon = stage.actionIcon;
  return (
    <article
      aria-label={`Order ${order.invoiceNo}`}
      className={`bg-slate-950 border ${stage.cardClass} rounded-2xl p-3.5 sm:p-4 space-y-3 shadow-md transition-all`}
    >
      <div className="flex items-center justify-between pb-2 border-b border-slate-800">
        <div>
          <span className={`text-sm sm:text-base font-extrabold font-mono ${stage.invoiceClass}`}>
            {order.invoiceNo}
          </span>
          <div className="text-xs text-slate-400 font-medium">
            {order.orderType} {!stage.compact && order.tableNo && `• Table ${order.tableNo}`}
          </div>
        </div>
        <span className="text-xs font-mono font-bold text-slate-400 bg-slate-900 px-2 py-1 rounded-lg border border-slate-800">
          {formatShortTime(order.createdAt)}
        </span>
      </div>

      {stage.compact ? (
        <div className="space-y-1.5 text-xs text-slate-300">
          {order.items?.map((item) => (
            <div
              key={item.id}
              className="font-semibold bg-slate-900/50 p-2 rounded-xl border border-slate-800/60"
            >
              {item.quantity}× {item.productName}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {order.items?.map((item) => (
            <div
              key={item.id}
              className="text-xs bg-slate-900/50 p-2 rounded-xl border border-slate-800/60"
            >
              <div className="font-bold text-slate-100 flex justify-between">
                <span>
                  {item.quantity}× {item.productName}
                </span>
              </div>
              {item.toppings && item.toppings.length > 0 && (
                <div className="text-[11px] text-amber-400/90 pl-2 mt-0.5">
                  + {item.toppings.map((t) => t.toppingName).join(', ')}
                </div>
              )}
              {item.specialInstructions && (
                <div className="text-[11px] text-red-400 italic pl-2 font-semibold mt-0.5">
                  &quot;{item.specialInstructions}&quot;
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <button
        onClick={onAdvance}
        disabled={busy}
        className={`w-full py-2.5 ${stage.buttonClass} font-extrabold text-xs rounded-xl shadow-md flex items-center justify-center space-x-1.5 transition-all`}
      >
        <span>{stage.action}</span>
        <ActionIcon className="w-4 h-4" />
      </button>
    </article>
  );
}

interface KitchenColumnProps {
  stage: KitchenStage;
  orders: OrderRecord[];
  /** Hidden on small screens unless its tab (or "all") is picked. */
  visibleOnMobile: boolean;
  updatingOrderId: string | null;
  onAdvance: (orderId: string, status: OrderStatus) => void;
}

export function KitchenColumn({
  stage: stageKey,
  orders,
  visibleOnMobile,
  updatingOrderId,
  onAdvance,
}: KitchenColumnProps) {
  const stage = KITCHEN_STAGES[stageKey];
  const Icon = stage.icon;
  return (
    <section
      aria-label={stage.title}
      className={`bg-slate-900/70 border border-slate-800/80 rounded-2xl flex flex-col h-full overflow-hidden shadow-lg ${
        visibleOnMobile ? 'flex' : 'hidden lg:flex'
      }`}
    >
      <div className="p-3.5 sm:p-4 border-b border-slate-800 bg-slate-900 flex items-center justify-between shrink-0">
        <h3 className={`font-bold text-sm ${stage.titleClass} flex items-center space-x-2`}>
          <Icon className="w-4 h-4" />
          <span>{stage.title}</span>
        </h3>
        <span
          className={`px-2 py-0.5 ${stage.countClass} rounded-full font-mono text-xs font-bold border`}
        >
          {orders.length}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3.5">
        {orders.length === 0 ? (
          <div className="text-center py-10 text-xs text-slate-500">{stage.empty}</div>
        ) : (
          orders.map((order) => (
            <KitchenOrderCard
              key={order.id}
              order={order}
              stage={stage}
              busy={updatingOrderId === order.id}
              onAdvance={() => onAdvance(order.id, stage.next)}
            />
          ))
        )}
      </div>
    </section>
  );
}
