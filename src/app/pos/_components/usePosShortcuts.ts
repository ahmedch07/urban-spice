'use client';

import { useEffect, useEffectEvent } from 'react';

interface PosShortcutHandlers {
  /** F4 / "pos-shortcut-new-order" event. */
  onNewOrder: () => void;
  /** F8 / "pos-shortcut-checkout" event. */
  onCheckout: () => void;
  /** Escape key. */
  onEscape: () => void;
}

/**
 * Global POS keyboard shortcuts (F2 search, F4 new order, F8 checkout, Esc
 * close modals) plus the custom window events fired from the navbar.
 * Listeners are attached once; handlers always see the latest render's state.
 */
export function usePosShortcuts({ onNewOrder, onCheckout, onEscape }: PosShortcutHandlers) {
  const newOrder = useEffectEvent(() => onNewOrder());
  const checkout = useEffectEvent(() => onCheckout());
  const escape = useEffectEvent(() => onEscape());

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        const searchInput = document.getElementById('pos-search-input');
        if (searchInput) searchInput.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        newOrder();
      } else if (e.key === 'F8') {
        e.preventDefault();
        checkout();
      } else if (e.key === 'Escape') {
        escape();
      }
    };

    const handleNewOrder = () => newOrder();
    const handleCheckout = () => checkout();

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pos-shortcut-new-order', handleNewOrder);
    window.addEventListener('pos-shortcut-checkout', handleCheckout);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pos-shortcut-new-order', handleNewOrder);
      window.removeEventListener('pos-shortcut-checkout', handleCheckout);
    };
  }, []);
}
