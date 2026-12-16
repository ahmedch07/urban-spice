export function StepLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="block text-xs font-black text-amber-400 uppercase tracking-wider mb-2">
      {children}
    </label>
  );
}
