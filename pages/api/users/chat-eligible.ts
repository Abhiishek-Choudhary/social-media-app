import { getSession } from "next-auth/react";
import { connectDB } from "@/lib/mongodb"; // your DB connect helper
import User from "@/models/User"; // your User mongoose model
import Message from "@/models/Message"; // your Message mongoose model

export default async function handler(req: any, res: any) {
  const session = await getSession({ req });
  if (!session) return res.status(401).json({ error: "Unauthorized" });

  const currentUserEmail = session.user?.email;

  await connectDB();

  // 1. Find user record for current user
  const currentUser = await User.findOne({ email: currentUserEmail });
  if (!currentUser) return res.status(404).json({ error: "User not found" });

  // 2. Users I follow (following is ObjectId[])
  const followingIds = currentUser.following || []; // ObjectId[]

  // 3. Users who follow me (followers is array of emails)
  // Find all users whose followers include currentUserEmail
  const followersUsers = await User.find({ followers: currentUserEmail }, "_id");

  const followerIds = followersUsers.map((u) => u._id);

  // 4. Users who messaged me or I messaged
  // Get distinct sender and receiver emails from Message collection
  const messagesEmailsRaw = await Message.find({
    $or: [
      { sender: currentUserEmail },
      { receiver: currentUserEmail },
    ],
  }).distinct("sender receiver");

  // Flatten distinct returns array of emails, but can contain duplicates, so deduplicate
  const messagesEmailsSet = new Set(messagesEmailsRaw);
  messagesEmailsSet.delete(currentUserEmail); // exclude self

  // Find user _ids by email from messagesEmailsSet
  const messageUsers = await User.find(
    { email: { $in: Array.from(messagesEmailsSet) } },
    "_id"
  );
  const messageUserIds = messageUsers.map((u) => u._id);

  // Combine all user IDs in a Set to avoid duplicates
  const combinedIdsSet = new Set<string>();
  followingIds.forEach((id: any) => combinedIdsSet.add(id.toString()));
  followerIds.forEach((id) => combinedIdsSet.add(id.toString()));
  messageUserIds.forEach((id) => combinedIdsSet.add(id.toString()));

  // Fetch full user info for all combined IDs
  const chatUsers = await User.find(
    { _id: { $in: Array.from(combinedIdsSet) } },
    "_id username email image"
  );

  res.status(200).json(chatUsers);
}
