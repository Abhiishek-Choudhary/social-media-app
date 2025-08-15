import { connectDB } from '@/lib/mongodb';
import User from '@/models/User';
import ProfileUI from '@/components/ProfileUI';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { notFound } from 'next/navigation';

type Props = {
  params: { email: string };
};

export default async function UserProfilePage({ params }: Props) {
  const session = await getServerSession(authOptions);
  const loggedInEmail = session?.user?.email;
  const viewingEmail = decodeURIComponent(params.email);

  await connectDB();

  const userRaw = await User.findOne({ email: viewingEmail });

  if (!userRaw) {
    return notFound();
  }

  const user = {
    _id: userRaw._id.toString(),
    email: userRaw.email,
    username: userRaw.username || '',
    bio: userRaw.bio || '',
    image: userRaw.image || '',
    followers: userRaw.followers || [],
  };

  const safeSession = session
    ? {
        user: {
          email: session.user?.email!,
          name: session.user?.name ?? '',
          image: session.user?.image ?? '',
        },
      }
    : null;

  return <ProfileUI session={safeSession} user={user} />;
}
