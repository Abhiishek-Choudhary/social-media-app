// /api/users/following/route.ts
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";
import { NextResponse } from "next/server";

export async function GET() {
  await connectDB();
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json([], { status: 401 });
  }

  const user = await User.findOne({ email: session.user.email }).populate("following", "username email image");

  if (!user || !user.following) {
    return NextResponse.json([], { status: 200 });
  }

  return NextResponse.json(user.following, { status: 200 });
}
