'use client';

import { SessionProvider } from 'next-auth/react';
import { ReactNode } from 'react';
import AppProviders from '@/context/AppProviders'; // your socket etc
import { PostProvider } from '@/context/PostContext';
import { NotificationCountProvider } from '@/context/NotificationCountContext';

export default function ClientProviders({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <NotificationCountProvider>
      <AppProviders>
        <PostProvider>
          {children}
        </PostProvider>
      </AppProviders>
      </NotificationCountProvider>
    </SessionProvider>
  );
}
