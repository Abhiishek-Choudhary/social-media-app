"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react"; // ✅ to get logged-in user email
import { useSocket } from "@/context/SocketContext";
import { useNotificationCount } from "@/context/NotificationCountContext";

type Notification = {
  senderEmail: string;
  recipientEmail: string;
  type: "like" | "comment" | "message";
  createdAt: string;
  commentText?: string;
  _id?: string;
  isNew?: boolean;
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const socket = useSocket();
  const { setCount } = useNotificationCount();
  const { data: session } = useSession(); // ✅ get user email

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const res = await fetch("/api/notifications");
        const data = await res.json();
        setNotifications(data.notifications || []);
      } catch (err) {
        console.error("Failed to fetch notifications", err);
      }
    };

    const markAllAsRead = async () => {
      try {
        await fetch("/api/notifications/mark-as-read", { method: "POST" }); // ✅ fixed endpoint path
        setCount(0);
      } catch (err) {
        console.error("Failed to mark notifications as read", err);
      }
    };

    fetchNotifications().then(markAllAsRead);
  }, [setCount]);

  useEffect(() => {
    if (!socket || !session?.user?.email) return;

    // ✅ join socket with current logged-in user email
    socket.emit("join", { email: session.user.email });

    socket.on("new-notification", (notification: Notification) => {
      const newNotif = { ...notification, isNew: true };
      setNotifications((prev) => [newNotif, ...prev]);
      setCount((prev: number) => prev + 1);

      // ✅ Remove highlight after 3 seconds
      setTimeout(() => {
        setNotifications((prev) =>
          prev.map((n) =>
            n._id && newNotif._id && n._id === newNotif._id
              ? { ...n, isNew: false }
              : n
          )
        );
      }, 3000);
    });

    return () => {
      socket.off("new-notification");
    };
  }, [socket, session?.user?.email, setCount]);

  const typeStyles: Record<Notification["type"], { color: string; icon: string }> = {
    like: { color: "bg-pink-100 text-pink-800", icon: "❤️" },
    comment: { color: "bg-blue-100 text-blue-800", icon: "💬" },
    message: { color: "bg-green-100 text-green-800", icon: "📩" },
  };

  const renderNotificationText = (n: Notification) => {
    switch (n.type) {
      case "like":
        return "liked your post";
      case "comment":
        return "commented on your post";
      case "message":
        return "sent you a message";
      default:
        return "";
    }
  };

  return (
    <div className="p-4 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Notifications</h1>

      {notifications.length === 0 ? (
        <div className="text-gray-500 text-center py-8">
          No notifications yet 🎉
        </div>
      ) : (
        <ul className="space-y-4">
          {notifications.map((n) => {
            const style = typeStyles[n.type];
            return (
              <li
                key={n._id || `${n.senderEmail}-${n.createdAt}`} // ✅ stable fallback key
                className={`bg-white rounded-xl shadow-sm border p-4 hover:shadow-md transition ${
                  n.isNew ? "bg-blue-50" : ""
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${style.color}`}
                  >
                    <span>{style.icon}</span>
                    <span className="capitalize">{n.type}</span>
                  </span>

                  <div className="flex-1">
                    <p className="text-sm">
                      <strong className="text-gray-900">{n.senderEmail}</strong>{" "}
                      {renderNotificationText(n)}
                    </p>

                    {(n.type === "comment" || n.type === "message") &&
                      n.commentText && (
                        <p className="mt-1 text-gray-700 text-sm border-l-2 border-gray-300 pl-3 italic">
                          “{n.commentText}”
                        </p>
                      )}

                    <p className="text-xs text-gray-400 mt-2">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
