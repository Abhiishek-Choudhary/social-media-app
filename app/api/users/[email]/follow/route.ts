// app/api/users/[email]/follow/route.ts
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

// Utility to extract email from pathname
function getTargetEmail(req: NextRequest): string | null {
  const parts = req.nextUrl.pathname.split("/");
  const email = parts[parts.length - 2]; // 'follow' is last, email is before
  return email ? decodeURIComponent(email) : null;
}

export async function POST(req: NextRequest) {
  await connectDB();

  const followerEmail = req.nextUrl.searchParams.get("follower");
  const targetEmail = getTargetEmail(req);

  if (!followerEmail || !targetEmail) {
    return NextResponse.json({ error: "Missing emails" }, { status: 400 });
  }

  const followerUser = await User.findOne({ email: followerEmail });
  const targetUser = await User.findOne({ email: targetEmail });

  if (!followerUser || !targetUser) {
    return NextResponse.json({ error: "Users not found" }, { status: 404 });
  }

  // Add follower to target's followers
  await User.updateOne(
    { email: targetEmail },
    { $addToSet: { followers: followerEmail } }
  );

  // Add target user to follower's following list
  await User.updateOne(
    { email: followerEmail },
    { $addToSet: { following: targetUser._id } }
  );

  return NextResponse.json({ message: "Followed successfully" });
}

export async function DELETE(req: NextRequest) {
  await connectDB();

  const followerEmail = req.nextUrl.searchParams.get("follower");
  const targetEmail = getTargetEmail(req);

  if (!followerEmail || !targetEmail) {
    return NextResponse.json({ error: "Missing emails" }, { status: 400 });
  }

  const targetUser = await User.findOne({ email: targetEmail });

  if (!targetUser) {
    return NextResponse.json({ error: "Target user not found" }, { status: 404 });
  }

  // Remove follower from target's followers
  await User.updateOne(
    { email: targetEmail },
    { $pull: { followers: followerEmail } }
  );

  // Remove target user from follower's following
  await User.updateOne(
    { email: followerEmail },
    { $pull: { following: targetUser._id } }
  );

  return NextResponse.json({ message: "Unfollowed successfully" });
}
