"use client";

import { createContext, useContext, useState, ReactNode } from "react";

type NotificationCountContextType = {
  count: number;
  setCount: React.Dispatch<React.SetStateAction<number>>;
};

const NotificationCountContext = createContext<NotificationCountContextType | undefined>(undefined);

export function NotificationCountProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  return (
    <NotificationCountContext.Provider value={{ count, setCount }}>
      {children}
    </NotificationCountContext.Provider>
  );
}

export function useNotificationCount() {
  const context = useContext(NotificationCountContext);
  if (!context) {
    throw new Error("useNotificationCount must be used within a NotificationCountProvider");
  }
  return context;
}
