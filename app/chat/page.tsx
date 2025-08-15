"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/context/SocketContext";
import Image from "next/image";

type Message = {
  sender: string;
  receiver: string;
  text: string;
  createdAt: string;
  _id?: string;
};

type User = {
  _id: string;
  username: string;
  email: string;
  image?: string;
};

export default function ChatPage() {
  const { data: session, status } = useSession();
  const socket = useSocket();
  const [chatUsers, setChatUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const currentEmail = session?.user?.email || "";

  const fetchChatEligibleUsers = useCallback(async () => {
    if (!currentEmail) return;
    try {
      const res = await fetch("/api/users/chat-eligible", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setChatUsers(data.filter((u) => u.email !== currentEmail));
      }
    } catch (err) {
      console.error("Error fetching users:", err);
    }
  }, [currentEmail]);

  useEffect(() => {
    if (status === "authenticated" && currentEmail && socket) {
      fetchChatEligibleUsers();
      socket.emit("join", { email: currentEmail });
    }
  }, [status, currentEmail, socket, fetchChatEligibleUsers]);

  useEffect(() => {
    if (!socket || !selectedUser || !currentEmail) return;

    const roomName = [currentEmail, selectedUser.email].sort().join("_");
    socket.emit("join-room", { room: roomName });

    (async () => {
      try {
        // Load messages
        const res = await fetch(
          `/api/messages/${encodeURIComponent(selectedUser.email)}`
        );
        const data = await res.json();
        setMessages(Array.isArray(data) ? data : []);

        // Mark related message notifications as read
        await fetch("/api/notifications/mark-as-read", { method: "POST" });
      } catch (err) {
        console.error("Error loading messages or marking read:", err);
      }
    })();

    return () => {
      socket.emit("leave-room", { room: roomName });
      setMessages([]);
    };
  }, [selectedUser, socket, currentEmail]);

  useEffect(() => {
    if (!socket) return;

    const handleReceiveMessage = (msg: Message) => {
      if (msg.sender === currentEmail) return;

      if (
        (msg.sender === selectedUser?.email && msg.receiver === currentEmail) ||
        (msg.receiver === selectedUser?.email && msg.sender === currentEmail)
      ) {
        setMessages((prevMessages) => {
          const exists = prevMessages.some(
            (m) =>
              m._id === msg._id ||
              (m.text === msg.text && m.createdAt === msg.createdAt)
          );
          if (exists) return prevMessages;
          return [...prevMessages, msg].sort(
            (a, b) =>
              new Date(a.createdAt).getTime() -
              new Date(b.createdAt).getTime()
          );
        });
      }

      if (
        msg.receiver === currentEmail &&
        !chatUsers.some((u) => u.email === msg.sender)
      ) {
        fetchChatEligibleUsers();
      }
    };

    socket.on("receive-message", handleReceiveMessage);
    return () => {
      socket.off("receive-message", handleReceiveMessage);
    };
  }, [socket, selectedUser, currentEmail, chatUsers, fetchChatEligibleUsers]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

const handleSend = useCallback(() => {
  if (!text.trim() || !selectedUser || !socket) return;

  const newText = text.trim();
  setText("");

  const optimisticMessage: Message = {
    sender: currentEmail,
    receiver: selectedUser.email,
    text: newText,
    createdAt: new Date().toISOString(),
    _id: `temp-${Date.now()}`
  };

  // Show message instantly
  setMessages((prev) => [...prev, optimisticMessage]);

  const roomName = [currentEmail, selectedUser.email].sort().join("_");

  // Send message to socket (server will handle saving + notification)
  socket.emit("send-message", {
    sender: currentEmail,
    receiver: selectedUser.email,
    text: newText,
    room: roomName
  });

}, [text, selectedUser, socket, currentEmail]);

  const disabled = !socket || status !== "authenticated";

  return (
    <div className="flex h-[80vh] border rounded overflow-hidden shadow-md">
      {/* Sidebar */}
      <div className="w-1/3 border-r overflow-y-auto bg-white">
        <h2 className="p-3 font-semibold border-b sticky top-0 bg-white z-10">
          Chats
        </h2>
        {chatUsers.length === 0 && (
          <div className="p-4 text-gray-500 text-center">
            No chat users found.
          </div>
        )}
        {chatUsers.map((user) => (
          <div
            key={user._id}
            onClick={() => setSelectedUser(user)}
            tabIndex={0}
            role="button"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") setSelectedUser(user);
            }}
            className={`p-3 flex items-center cursor-pointer hover:bg-gray-100 focus:bg-gray-200 outline-none ${
              selectedUser?._id === user._id ? "bg-gray-200" : ""
            }`}
          >
            <Image
              src={user.image || "/default-avatar.png"}
              alt={user.username}
              width={40}
              height={40}
              className="rounded-full mr-3 object-cover"
              unoptimized
            />
            <span className="font-medium truncate">{user.username}</span>
          </div>
        ))}
      </div>

      {/* Chat area */}
      <div className="flex-1 flex flex-col bg-gray-50">
        {selectedUser ? (
          <>
            <div className="p-3 border-b font-semibold bg-white sticky top-0 z-10">
              Chat with {selectedUser.username}
            </div>
            <div
              className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100"
              style={{ scrollBehavior: "smooth" }}
            >
              {messages.length === 0 && (
                <p className="text-center text-gray-400 mt-4">
                  No messages yet. Say hi!
                </p>
              )}
              {messages.map((msg, index) => (
                <div
                  key={msg._id ?? index}
                  className={`max-w-xs p-2 rounded-lg break-words whitespace-pre-wrap ${
                    msg.sender === currentEmail
                      ? "bg-blue-500 text-white ml-auto"
                      : "bg-white border border-gray-300 text-black mr-auto"
                  }`}
                >
                  {msg.text}
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
            <div className="p-3 border-t bg-white flex items-center gap-2">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSend()}
                className="flex-1 border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
                placeholder="Type a message..."
                disabled={disabled}
                aria-label="Type a message"
              />
              <button
                onClick={handleSend}
                disabled={!text.trim() || disabled}
                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 rounded transition"
                aria-label="Send message"
              >
                Send
              </button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500 select-none">
            Select a user to start chatting
          </div>
        )}
      </div>
    </div>
  );
}
