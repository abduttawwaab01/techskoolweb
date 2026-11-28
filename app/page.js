import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import ChatApp from '@/components/ChatApp';

export default async function HomePage() {
  const session = await auth();
  if (!session) redirect('/login');
  return <ChatApp user={session.user} />;
}
