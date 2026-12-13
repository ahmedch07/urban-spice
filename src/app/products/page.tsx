'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/sonner';
import { DataTable } from '@/components/ui/data-table';
import { DeleteConfirmModal } from '@/components/ui/delete-confirm-modal';
import { getProductColumns } from '@/columns';
import { Search } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import type { CategoryItem, ProductItem } from '@/lib/types';
import { ProductsHeader } from './_components/ProductsHeader';
import { CategoryRibbon } from './_components/CategoryRibbon';
import { ProductModal } from './_components/ProductModal';
import { CategoryModal } from './_components/CategoryModal';

export default function ProductsPage() {
  const router = useRouter();
  const { currentUser, products, categories, refreshProducts, refreshCategories, isGlobalLoading } =
    useApp();
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isGlobalLoading && currentUser && currentUser.role === 'CASHIER') {
      toast.error('Access Denied: Cashier accounts cannot access Products Catalog');
      router.replace('/pos');
    }
  }, [currentUser, isGlobalLoading, router]);

  // Add/Edit Product Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editProduct, setEditProduct] = useState<ProductItem | null>(null);

  // Add/Edit Category Modal
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [editCategory, setEditCategory] = useState<CategoryItem | null>(null);

  // Delete Product Modal
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState<Pick<ProductItem, 'id' | 'name'> | null>(
    null,
  );
  const [deleteErrorMsg, setDeleteErrorMsg] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    // Silent background refresh
    refreshCategories();
    refreshProducts();
  }, [refreshCategories, refreshProducts]);

  const handleOpenModal = useCallback((prod: ProductItem | null = null) => {
    setEditProduct(prod);
    setIsModalOpen(true);
  }, []);

  const handleOpenCatModal = (cat: CategoryItem | null = null) => {
    setEditCategory(cat);
    setIsCatModalOpen(true);
  };

  const handleOpenDeleteModal = useCallback(
    (id: string) => {
      const prod = products.find((p) => p.id === id);
      setDeletingProduct(prod || { id, name: 'this product' });
      setDeleteErrorMsg('');
      setIsDeleteModalOpen(true);
    },
    [products],
  );

  const handleConfirmDeleteProduct = async () => {
    if (!deletingProduct) return;
    setIsDeleting(true);
    setDeleteErrorMsg('');
    try {
      const res = await fetch(`/api/products?id=${deletingProduct.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setDeleteErrorMsg(data.error || 'Failed to delete product');
        setIsDeleting(false);
        return;
      }
      setIsDeleteModalOpen(false);
      refreshProducts();
    } catch (error) {
      console.error('Failed to delete product', error);
      setDeleteErrorMsg('Network error deleting product');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.SKU.toLowerCase().includes(q) ||
        (p.category?.name && p.category.name.toLowerCase().includes(q)),
    );
  }, [products, searchQuery]);

  const columns = useMemo(
    () =>
      getProductColumns({
        onEdit: handleOpenModal,
        onDelete: handleOpenDeleteModal,
      }),
    [handleOpenModal, handleOpenDeleteModal],
  );

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
      <Sidebar
        userRole={currentUser?.role}
        userName={currentUser?.name}
        userEmail={currentUser?.email}
      />

      <div className="flex-1 flex flex-col h-full overflow-hidden">
        <Navbar title="Menu & Products Catalog Management" />

        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Header Action Banner */}
          <ProductsHeader
            productCount={products.length}
            categoryCount={categories.length}
            onOpenCategories={() => handleOpenCatModal()}
            onAddProduct={() => handleOpenModal()}
          />

          {/* Categories Grid Ribbon */}
          <CategoryRibbon categories={categories} onSelect={(c) => handleOpenCatModal(c)} />

          {/* Search Toolbar */}
          <div className="flex items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products by title, SKU, or category..."
                className="pl-10"
              />
            </div>
          </div>

          {/* Products List DataTable */}
          <DataTable
            columns={columns}
            data={filteredProducts}
            loadingMessage="Loading products catalog..."
            emptyMessage="No products found."
          />
        </main>
      </div>

      {/* Add/Edit Product Modal */}
      {isModalOpen && (
        <ProductModal
          product={editProduct}
          categories={categories}
          onClose={() => setIsModalOpen(false)}
          onSuccess={async () => {
            await refreshProducts();
            setIsModalOpen(false);
            toast.success(
              editProduct ? 'Product updated successfully' : 'Product created successfully',
            );
          }}
        />
      )}

      {/* Add/Edit Category Modal */}
      {isCatModalOpen && (
        <CategoryModal
          category={editCategory}
          onClose={() => setIsCatModalOpen(false)}
          onSuccess={() => {
            setIsCatModalOpen(false);
            refreshCategories();
            refreshProducts();
          }}
        />
      )}

      {/* Delete Product Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={isDeleteModalOpen && !!deletingProduct}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDeleteProduct}
        isLoading={isDeleting}
        errorMsg={deleteErrorMsg}
        title="Delete Product Item?"
        description={
          deletingProduct ? (
            <>
              Are you sure you want to delete{' '}
              <span className="text-slate-200 font-bold">{deletingProduct.name}</span>? This action
              cannot be undone.
            </>
          ) : undefined
        }
        confirmText="Delete Product"
      />
    </div>
  );
}
