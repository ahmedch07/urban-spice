'use client';

import type { ComponentType } from 'react';
import {
  Plus,
  UserPlus,
  UserCheck,
  Armchair,
  ShoppingBag as TakeawayIcon,
  Truck,
  X,
  ChevronRight,
  MapPin,
} from 'lucide-react';
import { CustomerItem, OrderType, RestaurantTableItem, RiderItem } from '@/lib/types';
import { useApp } from '@/context/AppContext';
import { OptionSelect } from '@/components/ui/option-select';

const ORDER_TYPE_TABS: {
  type: OrderType;
  label: string;
  Icon: ComponentType<{ className?: string }>;
}[] = [
  { type: 'DINE_IN', label: 'Dine In', Icon: Armchair },
  { type: 'TAKEAWAY', label: 'Takeaway', Icon: TakeawayIcon },
  { type: 'DELIVERY', label: 'Delivery', Icon: Truck },
];

interface CartOrderSetupProps {
  orderType: OrderType;
  onOrderTypeChange: (type: OrderType) => void;
  selectedTable: RestaurantTableItem | null;
  onOpenTableModal: () => void;
  onRemoveTable: () => void;
  selectedRider?: RiderItem | null;
  onSelectRider?: (rider: RiderItem | null) => void;
  selectedCustomer: CustomerItem | null;
  onOpenCustomerModal: () => void;
  onRemoveCustomer: () => void;
}

/** Order type tabs plus the table / rider / customer cards in the cart header. */
export default function CartOrderSetup({
  orderType,
  onOrderTypeChange,
  selectedTable,
  onOpenTableModal,
  onRemoveTable,
  selectedRider,
  onSelectRider,
  selectedCustomer,
  onOpenCustomerModal,
  onRemoveCustomer,
}: CartOrderSetupProps) {
  const { riders } = useApp();

  return (
    <>
      {/* Order Type Tabs (3 Tabs: Dine-In, Takeaway, Delivery) */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800">
        {ORDER_TYPE_TABS.map(({ type, label, Icon }) => (
          <button
            key={type}
            onClick={() => onOrderTypeChange(type)}
            className={`py-1.5 px-1 rounded-lg text-xs font-bold flex items-center justify-center space-x-1 transition-all ${
              orderType === type
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Dine In Table Selector Card */}
      {orderType === 'DINE_IN' && (
        <div className="bg-slate-950 border border-slate-800/80 rounded-xl p-2 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center space-x-1">
              <Armchair className="w-3.5 h-3.5 text-amber-400" />
              <span>Assigned Table</span>
            </span>
            <button
              onClick={onOpenTableModal}
              className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold flex items-center space-x-0.5 underline"
            >
              <span>{selectedTable ? 'Change Table' : 'Select Table'}</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>

          {selectedTable ? (
            <div className="flex items-center justify-between bg-slate-900 px-3 py-2 rounded-lg border border-slate-800">
              <div>
                <span className="text-sm font-extrabold text-slate-100 font-mono">
                  {selectedTable.name}
                </span>
                <span className="text-[10px] text-slate-400 ml-2">
                  ({selectedTable.capacity} Seats)
                </span>
              </div>
              <button
                onClick={onRemoveTable}
                className="p-1 text-slate-500 hover:text-red-400 rounded transition-colors"
                title="Clear Table"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenTableModal}
              className="w-full py-2 bg-slate-900 hover:bg-slate-800/80 border border-dashed border-slate-700 hover:border-amber-500 text-amber-400 font-bold text-xs rounded-lg flex items-center justify-center space-x-1.5 transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Choose Restaurant Table</span>
            </button>
          )}
        </div>
      )}

      {/* Delivery Rider & Address Card */}
      {orderType === 'DELIVERY' && (
        <div className="bg-slate-950 border border-slate-800/80 rounded-xl p-2 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center space-x-1">
              <Truck className="w-3.5 h-3.5 text-amber-400" />
              <span>Delivery Rider</span>
            </span>
          </div>

          {/* Rider select dropdown */}
          <OptionSelect
            value={selectedRider?.id || ''}
            onValueChange={(riderId) =>
              onSelectRider?.(riders.find((r) => r.id === riderId) || null)
            }
            aria-label="Delivery rider"
            options={[
              { value: '', label: '-- Assign Rider (Optional) --' },
              ...riders.map((r) => ({
                value: r.id,
                label: `${r.name} (${r.phone})${r.vehicleNo ? ` [${r.vehicleNo}]` : ''}`,
              })),
            ]}
            className="h-8 rounded-lg bg-slate-900 px-2.5 py-1.5 font-medium text-slate-200"
          />

          {/* Delivery address from customer */}
          {selectedCustomer?.address ? (
            <div className="flex items-start space-x-1.5 text-[11px] text-slate-300 bg-slate-900/60 p-2 rounded-lg border border-slate-800/60">
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span className="line-clamp-2">{selectedCustomer.address}</span>
            </div>
          ) : (
            <p className="text-[10px] text-amber-400/90 italic">
              * Please attach customer to record delivery address
            </p>
          )}
        </div>
      )}

      {/* Customer Selector Card */}
      <div className="bg-slate-950 border border-slate-800/80 rounded-xl p-2">
        {selectedCustomer ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 overflow-hidden">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs font-bold shrink-0">
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="truncate">
                <p className="text-xs font-bold text-slate-100 truncate">{selectedCustomer.name}</p>
                <p className="text-[11px] text-slate-400 font-mono">{selectedCustomer.phone}</p>
              </div>
            </div>
            <button
              onClick={onRemoveCustomer}
              className="p-1 text-slate-400 hover:text-red-400 rounded transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenCustomerModal}
            className="w-full py-1.5 flex items-center justify-center space-x-2 text-xs font-semibold text-slate-400 hover:text-amber-300 transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5 text-amber-400" />
            <span>Attach Customer (Optional)</span>
          </button>
        )}
      </div>
    </>
  );
}
