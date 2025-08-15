import { Server as NetServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import { NextApiResponse } from "next";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";
import Message from "@/models/Message";

type NextApiResponseWithSocket = NextApiResponse & {
  socket: {
    server: NetServer & { io?: SocketIOServer };
  };
};

export default function initSocket(res: NextApiResponseWithSocket) {
  if (!res.socket.server.io) {
    const io = new SocketIOServer(res.socket.server, {
      path: "/api/socket",
      addTrailingSlash: false,
      cors: {
        origin: "*", // TODO: restrict to your frontend URL in production
        methods: ["GET", "POST"],
      },
    });

    // Connect to DB once
    connectDB().catch(console.error);

    io.on("connection", (socket) => {
      console.log("✅ New socket connected:", socket.id);

      socket.on("join-room", (room: string) => {
        if (room) {
          socket.join(room);
          console.log(`📌 Socket ${socket.id} joined room ${room}`);
        }
      });

      socket.on("leave-room", (room: string) => {
        if (room) {
          socket.leave(room);
          console.log(`📌 Socket ${socket.id} left room ${room}`);
        }
      });

      socket.on(
        "send-message",
        async ({
          senderEmail,
          receiverEmail,
          message,
        }: {
          senderEmail: string;
          receiverEmail: string;
          message: string;
        }) => {
          try {
            const sender = await User.findOne({ email: senderEmail });
            const receiver = await User.findOne({ email: receiverEmail });

            if (!sender || !receiver) {
              socket.emit("chat_error", "Sender or receiver not found");
              return;
            }

            const isFollowing =
              sender.following &&
              sender.following.some(
                (id: any) => id.toString() === receiver._id.toString()
              );

            if (!isFollowing) {
              socket.emit(
                "chat_error",
                "You can only message people you follow"
              );
              return;
            }

            const newMessage = await Message.create({
              sender: senderEmail,
              receiver: receiverEmail,
              text: message,
              createdAt: new Date(),
            });

            const room = [senderEmail, receiverEmail].sort().join("_");

            io.to(room).emit("receive-message", newMessage);
          } catch (err) {
            console.error("❌ Message send error:", err);
            socket.emit("chat_error", "Internal server error");
          }
        }
      );

      socket.on("disconnect", () => {
        console.log(`❌ Socket disconnected: ${socket.id}`);
      });
    });

    res.socket.server.io = io;
  }

  return res.socket.server.io;
}
