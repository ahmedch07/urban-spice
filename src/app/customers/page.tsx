'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect, useMemo } from 'react';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import { Input } from '@/components/ui/input';
import { DataTable } from '@/components/ui/data-table';
import { DeleteConfirmModal } from '@/components/ui/delete-confirm-modal';
import { getCustomerColumns } from '@/columns';
import { Users, Search } from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { useApp } from '@/context/AppContext';
import type { CustomerItem, OrderRecord } from '@/lib/types';
import { CustomerProfileModal, type FavoriteProduct } from './_components/CustomerProfileModal';
import { EditCustomerModal } from './_components/EditCustomerModal';

export default function CustomersPage() {
  const { currentUser, customers, refreshCustomers } = useApp();
  const [searchQuery, setSearchQuery] = useState('');

  // View Customer Profile Drawer
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerItem | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [customerOrders, setCustomerOrders] = useState<OrderRecord[]>([]);
  const [favoriteProducts, setFavoriteProducts] = useState<FavoriteProduct[]>([]);

  // Edit Customer Modal
  const [editingCustomer, setEditingCustomer] = useState<CustomerItem | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Delete Customer Modal
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingCustomer, setDeletingCustomer] = useState<CustomerItem | null>(null);
  const [deleteErrorMsg, setDeleteErrorMsg] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    refreshCustomers();
  }, [refreshCustomers]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email && c.email.toLowerCase().includes(q)),
    );
  }, [customers, searchQuery]);

  const handleOpenProfile = async (customer: CustomerItem) => {
    setSelectedCustomer(customer);
    setIsProfileOpen(true);

    try {
      const res = await fetch(`/api/orders?search=${encodeURIComponent(customer.phone)}`);
      const data: { orders?: OrderRecord[] } = await res.json();
      if (data.orders) {
        setCustomerOrders(data.orders);

        const favMap: Record<string, FavoriteProduct> = {};
        data.orders.forEach((o) => {
          o.items?.forEach((item) => {
            const name = item.productName;
            if (!favMap[name]) favMap[name] = { name, count: 0 };
            favMap[name].count += item.quantity;
          });
        });

        const favList = Object.values(favMap)
          .sort((a, b) => b.count - a.count)
          .slice(0, 5);
        setFavoriteProducts(favList);
      }
    } catch {
      toast.error('Failed to load customer order history');
    }
  };

  const openEditModal = (c: CustomerItem) => {
    setEditingCustomer(c);
    setIsEditModalOpen(true);
  };

  const openDeleteModal = (c: CustomerItem) => {
    setDeletingCustomer(c);
    setDeleteErrorMsg('');
    setIsDeleteModalOpen(true);
  };

  const handleDeleteCustomer = async () => {
    if (!deletingCustomer) return;
    setIsDeleting(true);
    setDeleteErrorMsg('');
    try {
      const res = await fetch(`/api/pos/customers?id=${deletingCustomer.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteErrorMsg(data.error || 'Failed to delete customer');
        toast.error(data.error || 'Failed to delete customer');
        setIsDeleting(false);
        return;
      }
      toast.success('Customer deleted successfully');
      setIsDeleteModalOpen(false);
      refreshCustomers();
    } catch {
      toast.error('Network error deleting customer');
      setDeleteErrorMsg('Network error deleting customer');
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = useMemo(
    () =>
      getCustomerColumns({
        onOpenProfile: handleOpenProfile,
        onEdit: openEditModal,
        onDelete: openDeleteModal,
      }),
    [],
  );

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
      <Sidebar
        userRole={currentUser?.role}
        userName={currentUser?.name}
        userEmail={currentUser?.email}
      />

      <div className="flex-1 flex flex-col h-full overflow-hidden">
        <Navbar title="Customer Relationship & Order Intelligence Management" />

        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
            <div className="flex items-center space-x-2">
              <Users className="w-5 h-5 text-amber-400" />
              <h3 className="font-bold text-slate-100 text-base">Registered Store Customers</h3>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <Input
                type="text"
                placeholder="Search by name, phone or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <DataTable
            columns={columns}
            data={filteredCustomers}
            isLoading={false}
            loadingMessage="Loading customers..."
            emptyMessage="No customer records found"
          />
        </main>
      </div>

      {/* View Customer Profile Modal */}
      {isProfileOpen && selectedCustomer && (
        <CustomerProfileModal
          customer={selectedCustomer}
          orders={customerOrders}
          favoriteProducts={favoriteProducts}
          onClose={() => setIsProfileOpen(false)}
        />
      )}

      {/* Edit Customer Modal */}
      {isEditModalOpen && editingCustomer && (
        <EditCustomerModal
          customer={editingCustomer}
          onClose={() => setIsEditModalOpen(false)}
          onSuccess={() => {
            setIsEditModalOpen(false);
            refreshCustomers();
          }}
        />
      )}

      {/* Delete Customer Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={isDeleteModalOpen && !!deletingCustomer}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteCustomer}
        isLoading={isDeleting}
        errorMsg={deleteErrorMsg}
        title="Delete Customer Profile?"
        description={
          deletingCustomer ? (
            <>
              Are you sure you want to delete customer{' '}
              <strong className="text-slate-200">{deletingCustomer.name}</strong> (
              {deletingCustomer.phone})?
            </>
          ) : undefined
        }
        confirmText="Delete Profile"
      />
    </div>
  );
}
