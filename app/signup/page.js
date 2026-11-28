import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import AuthForm from '@/components/AuthForm';

export const metadata = { title: 'Create account · Techskool Chat' };

export default async function SignupPage() {
  const session = await auth();
  if (session) redirect('/');
  return <AuthForm mode="signup" />;
}
