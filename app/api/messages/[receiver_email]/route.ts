import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { connectDB } from "@/lib/mongodb";
import Message from "@/models/Message";
import User from "@/models/User";
import Notification from "@/models/Notification";

// ✅ GET: Fetch all messages between logged-in user and receiver
export async function GET(
  req: Request,
  { params }: { params: { receiver_email: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();

  const receiverEmail = decodeURIComponent(params.receiver_email);

  const messages = await Message.find({
    $or: [
      { sender: session.user.email, receiver: receiverEmail },
      { sender: receiverEmail, receiver: session.user.email },
    ],
  })
    .sort({ createdAt: 1 }) // oldest → newest
    .lean();

  return NextResponse.json(messages);
}

// ✅ POST: Send a message to receiver
export async function POST(
  req: Request,
  { params }: { params: { receiver_email: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();

  const { sender, receiver } = await req.json();

  const body = await req.json();
  const text = (body?.text || "").trim();
  if (!text) {
    return NextResponse.json({ error: "Message cannot be empty" }, { status: 400 });
  }

  const receiverEmail = decodeURIComponent(params.receiver_email);

  const receiverUser = await User.findOne({ email: receiverEmail }).select("_id email");
  if (!receiverUser) {
    return NextResponse.json({ error: "Receiver not found" }, { status: 404 });
  }

  const newMessage = await Message.create({
    sender: session.user.email,
    receiver: receiverEmail,
    text,
    createdAt: new Date(),
  });

    await Notification.create({
    recipientEmail: receiver,
    senderEmail: sender,
    type: "message",
    commentText: text,
    read: false
  });

  // 🔹 If you want to integrate Socket.IO push from here:
  // import { io } from "@/lib/socket"; // make sure you initialize this once
  // io.to(receiverEmail).emit("receive-message", newMessage);

  return NextResponse.json(newMessage);
}
