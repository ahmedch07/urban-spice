'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect, useMemo } from 'react';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';
import { DeleteConfirmModal } from '@/components/ui/delete-confirm-modal';
import { getEmployeeColumns } from '@/columns';
import { toast } from '@/components/ui/sonner';
import { UserCheck, Plus } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import type { EmployeeRecord } from '@/lib/types';
import { useRouter } from 'next/navigation';
import { CreateEmployeeModal } from './_components/CreateEmployeeModal';
import { EditEmployeeModal } from './_components/EditEmployeeModal';

export default function EmployeesPage() {
  const router = useRouter();
  const { currentUser, employees, refreshEmployees, isGlobalLoading } = useApp();
  const staff: EmployeeRecord[] = employees;

  useEffect(() => {
    if (!isGlobalLoading && currentUser && currentUser.role !== 'ADMIN') {
      toast.error('Access Denied: Admin privileges required to access Staff Management');
      router.replace('/pos');
    }
  }, [currentUser, isGlobalLoading, router]);

  // Add Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Edit Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeRecord | null>(null);

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingEmployee, setDeletingEmployee] = useState<EmployeeRecord | null>(null);
  const [deleteErrorMsg, setDeleteErrorMsg] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    refreshEmployees();
  }, [refreshEmployees]);

  const openEditModal = (emp: EmployeeRecord) => {
    setEditingEmployee(emp);
    setIsEditModalOpen(true);
  };

  const openDeleteModal = (emp: EmployeeRecord) => {
    setDeletingEmployee(emp);
    setDeleteErrorMsg('');
    setIsDeleteModalOpen(true);
  };

  const handleDeleteEmployee = async () => {
    if (!deletingEmployee) return;
    setIsDeleting(true);
    setDeleteErrorMsg('');
    try {
      const res = await fetch(`/api/employees?id=${deletingEmployee.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteErrorMsg(data.error || 'Failed to delete employee');
        toast.error(data.error || 'Failed to delete employee');
        setIsDeleting(false);
        return;
      }
      toast.success('Employee account deleted');
      setIsDeleteModalOpen(false);
      refreshEmployees();
    } catch {
      toast.error('Network error deleting employee');
      setDeleteErrorMsg('Network error deleting employee');
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = useMemo(
    () =>
      getEmployeeColumns({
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
        <Navbar title="Staff & Access Management" />

        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Header Action Banner */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                <UserCheck className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-100">Employee Accounts & Roles</h2>
                <p className="text-xs text-slate-400">
                  Manage cashier and admin accounts for login access.
                </p>
              </div>
            </div>

            <Button variant="default" onClick={() => setIsModalOpen(true)} className="space-x-2">
              <Plus className="w-4 h-4" />
              <span>Add New Staff</span>
            </Button>
          </div>

          {/* Employees List DataTable */}
          <DataTable
            columns={columns}
            data={staff}
            isLoading={false}
            loadingMessage="Loading staff list..."
            emptyMessage='No employee accounts found. Click "Add New Staff" to create one.'
          />
        </main>
      </div>

      {/* Add Employee Modal */}
      {isModalOpen && (
        <CreateEmployeeModal
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => {
            setIsModalOpen(false);
            refreshEmployees();
          }}
        />
      )}

      {/* Edit Employee Modal */}
      {isEditModalOpen && editingEmployee && (
        <EditEmployeeModal
          employee={editingEmployee}
          onClose={() => setIsEditModalOpen(false)}
          onSuccess={() => {
            setIsEditModalOpen(false);
            refreshEmployees();
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={isDeleteModalOpen && !!deletingEmployee}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteEmployee}
        isLoading={isDeleting}
        errorMsg={deleteErrorMsg}
        title="Delete Staff Account?"
        description={
          deletingEmployee ? (
            <>
              Are you sure you want to delete{' '}
              <span className="text-slate-200 font-bold">{deletingEmployee.name}</span> (
              {deletingEmployee.email})? This action cannot be undone.
            </>
          ) : undefined
        }
        confirmText="Delete Account"
      />
    </div>
  );
}
