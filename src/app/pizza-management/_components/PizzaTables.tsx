'use client';

import { useMemo } from 'react';
import { DataTable } from '@/components/ui/data-table';
import { getFlavorColumns, getSizeColumns, getCrustColumns, getToppingColumns } from '@/columns';
import type { CrustItem, PizzaFlavorItem, PizzaSizeItem, ToppingItem } from '@/lib/types';
import type { GenericItemType, PizzaTab } from './types';

interface PizzaTablesProps {
  activeTab: PizzaTab;
  flavors: PizzaFlavorItem[];
  sizes: PizzaSizeItem[];
  crusts: CrustItem[];
  toppings: ToppingItem[];
  onEditFlavor: (flavor: PizzaFlavorItem) => void;
  onDeleteFlavor: (id: string) => void;
  onEditSize: (size: PizzaSizeItem) => void;
  onDeleteSize: (id: string) => void;
  onEditGeneric: (type: GenericItemType, item: CrustItem | ToppingItem) => void;
  onDeleteGeneric: (type: GenericItemType, id: string) => void;
}

export function PizzaTables({
  activeTab,
  flavors,
  sizes,
  crusts,
  toppings,
  onEditFlavor,
  onDeleteFlavor,
  onEditSize,
  onDeleteSize,
  onEditGeneric,
  onDeleteGeneric,
}: PizzaTablesProps) {
  const flavorColumns = useMemo(
    () => getFlavorColumns({ sizes, onEdit: onEditFlavor, onDelete: onDeleteFlavor }),
    [sizes, onEditFlavor, onDeleteFlavor],
  );

  const sizeColumns = useMemo(
    () => getSizeColumns({ onEdit: onEditSize, onDelete: onDeleteSize }),
    [onEditSize, onDeleteSize],
  );

  const crustColumns = useMemo(
    () =>
      getCrustColumns({
        onEdit: (c) => onEditGeneric('crust', c),
        onDelete: (id) => onDeleteGeneric('crust', id),
      }),
    [onEditGeneric, onDeleteGeneric],
  );

  const toppingColumns = useMemo(
    () =>
      getToppingColumns({
        onEdit: (t) => onEditGeneric('topping', t),
        onDelete: (id) => onDeleteGeneric('topping', id),
      }),
    [onEditGeneric, onDeleteGeneric],
  );

  return (
    <>
      {/* TAB 1: FLAVORS */}
      {activeTab === 'flavors' && (
        <DataTable
          columns={flavorColumns}
          data={flavors}
          loadingMessage="Loading flavors..."
          emptyMessage="No pizza flavors found."
        />
      )}

      {/* TAB 2: SIZES */}
      {activeTab === 'sizes' && (
        <DataTable
          columns={sizeColumns}
          data={sizes}
          loadingMessage="Loading pizza sizes..."
          emptyMessage="No pizza sizes configured."
        />
      )}

      {/* TAB 3: CRUSTS */}
      {activeTab === 'crusts' && (
        <DataTable
          columns={crustColumns}
          data={crusts}
          loadingMessage="Loading crusts..."
          emptyMessage="No crust types found."
        />
      )}

      {/* TAB 4: TOPPINGS */}
      {activeTab === 'toppings' && (
        <DataTable
          columns={toppingColumns}
          data={toppings}
          loadingMessage="Loading toppings..."
          emptyMessage="No toppings found."
        />
      )}
    </>
  );
}
