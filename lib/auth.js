import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { pool } from './db';
import { normalizeEmail } from './helpers';

export const authOptions = {
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email address', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const email = normalizeEmail(credentials?.email);
        const password = String(credentials?.password || '');
        if (!email || !password) return null;

        const { rows } = await pool.query(
          `SELECT id, email, display_name, password_hash, role, is_active
           FROM users WHERE email = $1`,
          [email]
        );
        const user = rows[0];
        if (!user || !user.is_active) return null;

        const valid = await bcrypt.compare(password, user.password_hash);
        if (!valid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.display_name,
          role: user.role,
        };
      },
    }),
  ],
  session: { strategy: 'jwt', maxAge: 7 * 24 * 60 * 60 },
  pages: { signIn: '/login' },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};

export function auth() {
  return getServerSession(authOptions);
}

export async function requireUser() {
  const session = await auth();
  if (!session) {
    return { response: NextResponse.json({ error: 'Please log in to continue.' }, { status: 401 }) };
  }

  const { rows } = await pool.query('SELECT is_active FROM users WHERE id = $1', [
    session.user.id,
  ]);
  if (!rows.length || !rows[0].is_active) {
    return {
      response: NextResponse.json(
        { error: 'Your account is no longer active.' },
        { status: 403 }
      ),
    };
  }

  return { session };
}

export async function requireAdmin() {
  const session = await auth();
  if (!session) {
    return { response: NextResponse.json({ error: 'Please log in to continue.' }, { status: 401 }) };
  }
  if (session.user.role !== 'admin') {
    return { response: NextResponse.json({ error: 'Admin access required.' }, { status: 403 }) };
  }
  return { session };
}
