'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

type ProductImageProps = {
  src?: string | null;
  alt: string;
  className?: string;
  /** Text shown on the placeholder when there is no photo; defaults to alt. */
  label?: string | null;
  /** Small box (thumbnails): the placeholder shows only the first letter. */
  compact?: boolean;
};

/**
 * Product photo, or a plain cream panel with a small gold label (or, in
 * compact boxes, its first letter) when there is no photo or it fails to load.
 */
export function ProductImage({ src, alt, className, label, compact = false }: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (src && failedSrc !== src) {
    return (
      <img
        // A 404 can arrive before React hydrates and misses onError; catch it here.
        ref={(img) => {
          if (img?.complete && img.naturalWidth === 0) setFailedSrc(src);
        }}
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailedSrc(src)}
        className={cn('h-full w-full object-cover', className)}
      />
    );
  }

  const text = (label ?? alt).trim();

  if (compact) {
    return (
      <div
        aria-hidden
        className="grid h-full w-full place-items-center bg-[#f6ece0] text-lg font-black uppercase text-[#a4854f]"
      >
        {text.charAt(0)}
      </div>
    );
  }

  return (
    <div
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      className="h-full w-full bg-[#f6ece0] p-3"
    >
      <div className="flex h-full w-full items-center justify-center gap-3 rounded-xl border border-[#a4854f]/30 px-4">
        <span aria-hidden className="h-px w-6 shrink-0 bg-[#a4854f]/50" />
        <span className="text-center text-xs font-black uppercase tracking-[0.22em] text-[#a4854f]">
          {text}
        </span>
        <span aria-hidden className="h-px w-6 shrink-0 bg-[#a4854f]/50" />
      </div>
    </div>
  );
}
