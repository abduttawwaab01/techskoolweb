import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import AuthForm from '@/components/AuthForm';

export const metadata = { title: 'Sign in · Techskool Chat' };

export default async function LoginPage() {
  const session = await auth();
  if (session) redirect('/');
  return <AuthForm mode="login" />;
}
