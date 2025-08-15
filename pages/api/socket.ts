import { NextApiRequest } from "next";
import { Server as ServerIO } from "socket.io";
import { NextApiResponseWithSocket } from "@/types/NextApiResponseWithSocket";
import { connectDB } from "@/lib/mongodb";
import Message from "@/models/Message";
import User from "@/models/User";
import Notification from "@/models/Notification";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponseWithSocket
) {
  // Prevent re-initialization
  if (res.socket.server.io) {
    console.log("⚡ Socket.io already running");
    res.end();
    return;
  }

  console.log("🔌 Initializing Socket.io...");
  try {
    await connectDB();
    console.log("✅ DB connected for Socket.io");
  } catch (error) {
    console.error("❌ DB connection failed:", error);
    res.status(500).end();
    return;
  }

  const io = new ServerIO(res.socket.server, {
    path: "/api/socket",
    cors: {
      origin: "*", // change in production
      methods: ["GET", "POST"],
    },
  });

  res.socket.server.io = io;

  const onlineUsers = new Map<string, string>();

  io.on("connection", (socket) => {
    console.log("✅ User connected:", socket.id);

    socket.on("join", ({ email }) => {
      if (email) {
        onlineUsers.set(email, socket.id);
        console.log(`${email} joined, socket id: ${socket.id}`);
      }
    });

    socket.on("join-room", ({ room }) => {
      if (room) {
        socket.join(room);
        console.log(`Socket ${socket.id} joined room ${room}`);
      }
    });

    socket.on("leave-room", ({ room }) => {
      if (room) {
        socket.leave(room);
        console.log(`Socket ${socket.id} left room ${room}`);
      }
    });

    socket.on(
      "send-message",
      async ({
        sender,
        receiver,
        text,
        room,
      }: {
        sender: string;
        receiver: string;
        text: string;
        room?: string;
      }) => {
        try {
          if (!sender || !receiver) {
            console.log("⚠️ Missing sender or receiver");
            return;
          }

          if (!text?.trim()) {
            console.log("⚠️ Empty message ignored");
            return;
          }

          console.log(`💬 ${sender} → ${receiver}: ${text}`);

          // Ensure receiver exists
          const receiverUser = await User.findOne({ email: receiver })
            .select("_id email")
            .lean();
          if (!receiverUser) {
            console.log(`❌ Receiver ${receiver} not found`);
            return;
          }

          // 💾 Save message
          const newMessage = await Message.create({
            sender,
            receiver,
            text: text.trim(),
            createdAt: new Date(),
          });

          // 🔔 Save notification (safe try/catch)
          // 🔔 Save notification
          let notification;
          try {
            notification = await Notification.create({
              recipientEmail: receiver,
              senderEmail: sender,
              type: "message",
              commentText: text.trim(),
              read: false,
            });
            console.log("✅ Notification saved in DB:", notification._id);
          } catch (error: any) {
            console.error(
              "❌ Failed to save notification:",
              error.message,
              error
            );
          }

          // 📡 Send message to room if provided
          if (room) {
            socket.to(room).emit("receive-message", newMessage);
          }

          // 📡 Direct emit to receiver if online
          const receiverSocket = onlineUsers.get(receiver);
          if (receiverSocket) {
            io.to(receiverSocket).emit("receive-message", newMessage);
            if (notification) {
              io.to(receiverSocket).emit("new-notification", notification);
            }
          }

          // ✅ Acknowledge sender
          socket.emit("message-sent", newMessage);
        } catch (err) {
          console.error("❌ Error in send-message:", err);
          socket.emit("error", { message: "Message failed to send" });
        }
      }
    );

    socket.on("disconnect", () => {
      for (const [email, id] of onlineUsers.entries()) {
        if (id === socket.id) {
          onlineUsers.delete(email);
          console.log(`${email} disconnected`);
          break;
        }
      }
    });
  });

  res.end();
}
