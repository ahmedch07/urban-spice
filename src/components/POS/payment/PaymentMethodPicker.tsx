import type { LucideIcon } from 'lucide-react';
import { Banknote, Building2, CreditCard, Globe } from 'lucide-react';
import type { PaymentMethod } from '@/lib/types';

const METHODS: Array<{ value: PaymentMethod; label: string; icon: LucideIcon }> = [
  { value: 'CASH', label: 'Cash', icon: Banknote },
  { value: 'CARD', label: 'Card', icon: CreditCard },
  { value: 'BANK', label: 'Bank Transfer', icon: Building2 },
  { value: 'ONLINE', label: 'Online / Easypaisa', icon: Globe },
];

interface PaymentMethodPickerProps {
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
}

export function PaymentMethodPicker({ value, onChange }: PaymentMethodPickerProps) {
  return (
    <div className="space-y-2">
      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
        Payment Method
      </label>
      <div className="grid grid-cols-4 gap-2">
        {METHODS.map(({ value: method, label, icon: Icon }) => (
          <button
            key={method}
            type="button"
            onClick={() => onChange(method)}
            className={`py-3 rounded-2xl border flex flex-col items-center justify-center space-y-1.5 transition-all ${
              value === method
                ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold shadow-lg shadow-amber-500/20'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icon className="w-5 h-5" />
            <span className="text-xs">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
