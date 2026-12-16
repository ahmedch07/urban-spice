'use client';

import { useState } from 'react';
import { toast } from '@/components/ui/sonner';
import { api } from '@/lib/api-client';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface LogoutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Asks before signing out, then reloads on the login page. */
export function LogoutDialog({ open, onOpenChange }: LogoutDialogProps) {
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await api.post('/api/auth/logout');
    } catch {
      toast.error('Failed to log out cleanly');
    } finally {
      // Full reload on purpose: clears all in-memory staff data from AppContext.
      window.location.replace(new URL('/login', window.location.origin));
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Sign out of Urban Spice?</AlertDialogTitle>
          <AlertDialogDescription>
            You will need to sign in again to access the POS and administration.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoggingOut}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={isLoggingOut}
            onClick={(event) => {
              event.preventDefault();
              void handleLogout();
            }}
            className="bg-red-500 text-white shadow-red-500/20 hover:bg-red-400"
          >
            {isLoggingOut ? 'Logging out…' : 'Log out'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
