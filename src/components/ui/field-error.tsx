import { cn } from '@/lib/utils';

/** Inline validation message under a form field (react-hook-form `errors.x?.message`). */
export function FieldError({
  id,
  message,
  className,
}: {
  id?: string;
  message?: string;
  className?: string;
}) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className={cn('text-[11px] text-red-400 mt-1 font-medium', className)}>
      {message}
    </p>
  );
}
