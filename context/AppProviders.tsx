'use client';

import { ReactNode } from 'react';
import { SocketProvider } from './SocketContext';
import { useSession } from 'next-auth/react';

export default function AppProviders({ children }: { children: ReactNode }) {
  const { data: session } = useSession();
  const email = session?.user?.email || '';

  return <SocketProvider email={email}>{children}</SocketProvider>;
}
