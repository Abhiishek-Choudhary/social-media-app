"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useSocket } from "@/context/SocketContext";
import { useNotificationCount } from "@/context/NotificationCountContext";

export default function NotificationButton() {
  const { data: session, status } = useSession();
  const socket = useSocket();
  const { count, setCount } = useNotificationCount();
  const [animate, setAnimate] = useState(false);

  // Fetch initial unread count from API
  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const res = await fetch("/api/notifications");
        const data = await res.json();
        setCount(data.unreadCount || 0);
      } catch (err) {
        console.error("Failed to fetch notifications", err);
      }
    };

    if (status === "authenticated") {
      fetchNotifications();
    }
  }, [status, setCount]);

  // Listen for real-time updates via socket
  useEffect(() => {
    if (!socket || status !== "authenticated" || !session?.user?.email) return;

    socket.emit("join", { email: session.user.email });

    const handleNewNotification = () => {
      setCount((prev) => prev + 1);
      setAnimate(true);
      setTimeout(() => setAnimate(false), 300); // reset bounce
    };

    socket.on("new-notification", handleNewNotification);
    socket.on("receive-message", handleNewNotification);

    return () => {
      socket.off("new-notification", handleNewNotification);
      socket.off("receive-message", handleNewNotification);
    };
  }, [socket, status, session?.user?.email, setCount]);

  return (
    <Link
      href="/notifications"
      className="relative inline-flex items-center justify-center text-2xl"
    >
      🔔
      {count > 0 && (
        <span
          className={`absolute -top-1 -right-2 bg-red-500 text-white rounded-full min-w-[20px] h-[20px] px-1 flex items-center justify-center text-xs font-bold shadow-md transition-transform duration-300 ${
            animate ? "scale-110" : "scale-100"
          }`}
        >
          {count}
        </span>
      )}
    </Link>
  );
}
