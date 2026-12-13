'use client';

export const dynamic = 'force-dynamic';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import { toast } from '@/components/ui/sonner';
import { useApp } from '@/context/AppContext';
import { StoreSettingsForm } from './_components/StoreSettingsForm';
import { TablesManager } from './_components/TablesManager';

export default function SettingsPage() {
  const router = useRouter();
  const { currentUser, isGlobalLoading } = useApp();

  useEffect(() => {
    if (!isGlobalLoading && currentUser && currentUser.role !== 'ADMIN') {
      toast.error('Access Denied: Admin privileges required to access Store Settings');
      router.replace('/pos');
    }
  }, [currentUser, isGlobalLoading, router]);

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
      <Sidebar
        userRole={currentUser?.role}
        userName={currentUser?.name}
        userEmail={currentUser?.email}
      />

      <div className="flex-1 flex flex-col h-full overflow-hidden">
        <Navbar title="Shop Settings & Dine-In Table Management" />

        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Store Settings Form */}
          <StoreSettingsForm />

          {/* Restaurant Tables Management Card */}
          <TablesManager />
        </main>
      </div>
    </div>
  );
}
