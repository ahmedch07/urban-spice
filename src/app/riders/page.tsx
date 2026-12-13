'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DataTable } from '@/components/ui/data-table';
import { DeleteConfirmModal } from '@/components/ui/delete-confirm-modal';
import { getRiderColumns } from '@/columns';
import { toast } from '@/components/ui/sonner';
import { Truck, Plus, Search, RefreshCw } from 'lucide-react';
import { RiderFormModal } from './_components/RiderFormModal';
import { useApp } from '@/context/AppContext';
import { errorMessage, type RiderItem } from '@/lib/types';

async function requestRiders(): Promise<RiderItem[] | undefined> {
  const res = await fetch('/api/riders?all=true');
  const data: { riders?: RiderItem[] } = await res.json();
  return data.riders;
}

export default function RidersPage() {
  const { currentUser } = useApp();
  const [riders, setRiders] = useState<RiderItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRider, setEditingRider] = useState<RiderItem | null>(null);

  // Delete State
  const [deletingRider, setDeletingRider] = useState<RiderItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchRiders = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await requestRiders();
      if (list) setRiders(list);
    } catch {
      toast.error('Failed to load delivery riders');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    async function loadInitialRiders() {
      try {
        const list = await requestRiders();
        if (list) setRiders(list);
      } catch {
        toast.error('Failed to load delivery riders');
      } finally {
        setIsLoading(false);
      }
    }
    void loadInitialRiders();
  }, []);

  const filteredRiders = useMemo(() => {
    return riders.filter(
      (r) =>
        r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.phone.includes(searchQuery) ||
        (r.vehicleNo && r.vehicleNo.toLowerCase().includes(searchQuery.toLowerCase())),
    );
  }, [riders, searchQuery]);

  const handleOpenAddModal = () => {
    setEditingRider(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = useCallback((rider: RiderItem) => {
    setEditingRider(rider);
    setIsModalOpen(true);
  }, []);

  const handleToggleActive = useCallback(
    async (rider: RiderItem) => {
      try {
        const res = await fetch('/api/riders', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: rider.id, active: !rider.active }),
        });

        if (!res.ok) {
          toast.error('Failed to update rider status');
          return;
        }

        toast.success(`${rider.name} marked as ${!rider.active ? 'Available' : 'Offline'}`);
        fetchRiders();
      } catch {
        toast.error('Network error updating rider');
      }
    },
    [fetchRiders],
  );

  const handleDeleteRider = async () => {
    if (!deletingRider) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/riders?id=${deletingRider.id}`, { method: 'DELETE' });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete rider');
      }

      toast.success('Rider deleted successfully');
      setDeletingRider(null);
      fetchRiders();
    } catch (err) {
      toast.error(errorMessage(err, 'Failed to delete rider'));
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = useMemo(
    () =>
      getRiderColumns({
        onEdit: handleOpenEditModal,
        onDelete: (r) => setDeletingRider(r),
        onToggleActive: handleToggleActive,
        canManage: currentUser?.role === 'ADMIN' || currentUser?.role === 'MANAGER',
      }),
    [currentUser?.role, handleOpenEditModal, handleToggleActive],
  );

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
      <Sidebar
        userRole={currentUser?.role}
        userName={currentUser?.name}
        userEmail={currentUser?.email}
      />

      <div className="flex-1 flex flex-col h-full overflow-hidden">
        <Navbar title="Delivery Fleet & Riders Management" />

        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Top Bar */}
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-3xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 shadow-xl">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30 shrink-0">
                <Truck className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-100">Delivery Fleet</h2>
                <p className="text-xs text-slate-400">
                  {riders.filter((r) => r.active).length} Active • {riders.length} Total Registered
                  Riders
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-2.5" />
                <Input
                  type="text"
                  placeholder="Search name, phone, vehicle..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 bg-slate-950 border-slate-800 text-xs rounded-xl"
                />
              </div>

              <Button
                variant="outline"
                size="icon"
                onClick={fetchRiders}
                disabled={isLoading}
                className="rounded-xl border-slate-800 bg-slate-950 hover:bg-slate-800"
                title="Refresh Fleet"
              >
                <RefreshCw
                  className={`w-4 h-4 text-amber-400 ${isLoading ? 'animate-spin' : ''}`}
                />
              </Button>

              <Button
                onClick={handleOpenAddModal}
                className="rounded-xl font-extrabold text-xs shadow-md space-x-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Add Rider</span>
              </Button>
            </div>
          </div>

          {/* Riders DataTable */}
          <DataTable
            columns={columns}
            data={filteredRiders}
            isLoading={isLoading}
            loadingMessage="Loading delivery fleet..."
            emptyMessage="No delivery riders registered yet."
          />
        </main>
      </div>

      {/* Add/Edit Rider Modal */}
      {isModalOpen && (
        <RiderFormModal
          rider={editingRider}
          onClose={() => setIsModalOpen(false)}
          onSaved={(message) => {
            toast.success(message);
            setIsModalOpen(false);
            void fetchRiders();
          }}
        />
      )}

      {/* Delete Rider Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={!!deletingRider}
        onClose={() => setDeletingRider(null)}
        onConfirm={handleDeleteRider}
        isLoading={isDeleting}
        title="Delete Delivery Rider?"
        description={
          deletingRider
            ? `Are you sure you want to remove ${deletingRider.name} from the active delivery fleet?`
            : undefined
        }
        confirmText="Delete Rider"
      />
    </div>
  );
}
