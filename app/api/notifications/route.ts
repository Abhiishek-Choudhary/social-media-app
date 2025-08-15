// app/api/notifications/route.ts
import { connectDB } from "@/lib/mongodb";
import Notification from "@/models/Notification";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { NextResponse } from "next/server";

export async function GET() {
  await connectDB();

  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userEmail = session.user.email;

  const notifications = await Notification.find({
    recipientEmail: userEmail,
    type: { $in: ["like", "comment", "message"] },
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .select("senderEmail recipientEmail type commentText createdAt read")
    .lean();

  const unreadCount = await Notification.countDocuments({
    recipientEmail: userEmail,
    read: false,
    type: { $in: ["like", "comment", "message"] },
  });

  return NextResponse.json({ notifications, unreadCount });
}

export async function POST(req: Request) {
  await connectDB();

  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { recipientEmail, senderEmail, type, commentText } = await req.json();

  if (!recipientEmail || !senderEmail || !type) {
    return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
  }

  const notification = await Notification.create({
    recipientEmail,
    senderEmail,
    type,
    commentText: commentText || "",
    read: false,
  });

  return NextResponse.json(notification);
}
