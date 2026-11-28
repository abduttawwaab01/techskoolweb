import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import AdminConsole from '@/components/AdminConsole';

export const metadata = { title: 'Admin · Techskool Chat' };

export default async function AdminPage() {
  const session = await auth();
  if (!session) redirect('/login');
  if (session.user.role !== 'admin') redirect('/');
  return <AdminConsole />;
}
