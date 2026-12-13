'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import { toast } from '@/components/ui/sonner';
import { useApp } from '@/context/AppContext';
import type { CrustItem, PizzaFlavorItem, PizzaSizeItem, ToppingItem } from '@/lib/types';
import { PizzaHeader } from './_components/PizzaHeader';
import { PizzaTabs } from './_components/PizzaTabs';
import { PizzaTables } from './_components/PizzaTables';
import { FlavorModal } from './_components/FlavorModal';
import { SizeModal } from './_components/SizeModal';
import { GenericCrustToppingModal } from './_components/GenericCrustToppingModal';
import { PizzaDeleteModal } from './_components/PizzaDeleteModal';
import { usePizzaDelete } from './_components/usePizzaDelete';
import type { GenericItemType, PizzaTab } from './_components/types';

const NO_FLAVORS: PizzaFlavorItem[] = [];
const NO_SIZES: PizzaSizeItem[] = [];
const NO_CRUSTS: CrustItem[] = [];
const NO_TOPPINGS: ToppingItem[] = [];

export default function PizzaManagementPage() {
  const router = useRouter();
  const { currentUser, pizzaConfig, refreshPizzaConfig, isGlobalLoading } = useApp();
  const [activeTab, setActiveTab] = useState<PizzaTab>('flavors');

  useEffect(() => {
    if (!isGlobalLoading && currentUser && currentUser.role === 'CASHIER') {
      toast.error('Access Denied: Cashier accounts cannot access Pizza Management');
      router.replace('/pos');
    }
  }, [currentUser, isGlobalLoading, router]);

  // Derived straight from the shared context config.
  const flavors = pizzaConfig?.flavors || NO_FLAVORS;
  const sizes = pizzaConfig?.sizes || NO_SIZES;
  const crusts = pizzaConfig?.crusts || NO_CRUSTS;
  const toppings = pizzaConfig?.toppings || NO_TOPPINGS;

  // Modal States
  const [isFlavorModalOpen, setIsFlavorModalOpen] = useState(false);
  const [editFlavor, setEditFlavor] = useState<PizzaFlavorItem | null>(null);

  const [isSizeModalOpen, setIsSizeModalOpen] = useState(false);
  const [editSizeItem, setEditSizeItem] = useState<PizzaSizeItem | null>(null);

  const [isGenericModalOpen, setIsGenericModalOpen] = useState(false);
  const [genericType, setGenericType] = useState<GenericItemType>('crust');
  const [genericItem, setGenericItem] = useState<CrustItem | ToppingItem | null>(null);

  useEffect(() => {
    refreshPizzaConfig();
  }, [refreshPizzaConfig]);

  const fetchAllData = async () => {
    await refreshPizzaConfig();
  };

  const { deleteTarget, deleteErrorMsg, isDeleting, openDelete, closeDelete, confirmDelete } =
    usePizzaDelete(fetchAllData);

  // Flavor Handlers
  const handleOpenFlavorModal = useCallback((flavor: PizzaFlavorItem | null = null) => {
    setEditFlavor(flavor);
    setIsFlavorModalOpen(true);
  }, []);

  const handleOpenDeleteFlavor = useCallback(
    (id: string) => {
      const f = flavors.find((item) => item.id === id);
      openDelete({ type: 'flavor', id, name: f?.name });
    },
    [flavors, openDelete],
  );

  // Size Handlers
  const handleOpenSizeModal = useCallback((size: PizzaSizeItem | null = null) => {
    setEditSizeItem(size);
    setIsSizeModalOpen(true);
  }, []);

  const handleOpenDeleteSize = useCallback(
    (id: string) => {
      const s = sizes.find((item) => item.id === id);
      openDelete({ type: 'size', id, name: s?.name });
    },
    [sizes, openDelete],
  );

  // Generic Crust/Topping Handlers
  const handleOpenGenericModal = useCallback(
    (type: GenericItemType, item: CrustItem | ToppingItem | null = null) => {
      setGenericType(type);
      setGenericItem(item);
      setIsGenericModalOpen(true);
    },
    [],
  );

  const handleOpenDeleteGeneric = useCallback(
    (type: GenericItemType, id: string) => {
      const item = (type === 'crust' ? crusts : toppings).find((it) => it.id === id);
      openDelete({ type, id, name: item?.name });
    },
    [crusts, toppings, openDelete],
  );

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
      <Sidebar
        userRole={currentUser?.role}
        userName={currentUser?.name}
        userEmail={currentUser?.email}
      />

      <div className="flex-1 flex flex-col h-full overflow-hidden">
        <Navbar title="Pizza Flavors, Multi-Sizes, Crusts & Toppings Config" />

        <main className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-4 sm:space-y-6">
          {/* Top Banner */}
          <PizzaHeader
            activeTab={activeTab}
            onAddFlavor={() => handleOpenFlavorModal()}
            onAddSize={() => handleOpenSizeModal()}
            onAddGeneric={(type) => handleOpenGenericModal(type)}
          />

          {/* Navigation Tabs (Responsive) */}
          <PizzaTabs
            activeTab={activeTab}
            onChange={setActiveTab}
            counts={{
              flavors: flavors.length,
              sizes: sizes.length,
              crusts: crusts.length,
              toppings: toppings.length,
            }}
          />

          <PizzaTables
            activeTab={activeTab}
            flavors={flavors}
            sizes={sizes}
            crusts={crusts}
            toppings={toppings}
            onEditFlavor={handleOpenFlavorModal}
            onDeleteFlavor={handleOpenDeleteFlavor}
            onEditSize={handleOpenSizeModal}
            onDeleteSize={handleOpenDeleteSize}
            onEditGeneric={handleOpenGenericModal}
            onDeleteGeneric={handleOpenDeleteGeneric}
          />
        </main>
      </div>

      {/* Add/Edit Flavor Modal */}
      {isFlavorModalOpen && (
        <FlavorModal
          flavor={editFlavor}
          sizes={sizes}
          onClose={() => setIsFlavorModalOpen(false)}
          onSuccess={async () => {
            await fetchAllData();
            setIsFlavorModalOpen(false);
            toast.success(
              editFlavor
                ? 'Pizza flavor updated successfully'
                : 'Pizza flavor created successfully',
            );
          }}
        />
      )}

      {/* Add/Edit Size Modal */}
      {isSizeModalOpen && (
        <SizeModal
          sizeItem={editSizeItem}
          onClose={() => setIsSizeModalOpen(false)}
          onSuccess={() => {
            setIsSizeModalOpen(false);
            fetchAllData();
          }}
        />
      )}

      {/* Generic Crust/Topping Modal */}
      {isGenericModalOpen && (
        <GenericCrustToppingModal
          type={genericType}
          item={genericItem}
          onClose={() => setIsGenericModalOpen(false)}
          onSuccess={() => {
            setIsGenericModalOpen(false);
            fetchAllData();
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      <PizzaDeleteModal
        target={deleteTarget}
        isDeleting={isDeleting}
        errorMsg={deleteErrorMsg}
        onClose={closeDelete}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
