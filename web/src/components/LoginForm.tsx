'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

interface LoginFormProps {
  nextPath: string;
}

export function LoginForm({ nextPath }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createBrowserSupabaseClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        setLoading(false);
        return;
      }

      const safeNext = nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/dashboard';
      router.push(safeNext);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-5">
      <div>
        <label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wider text-[#59665F]">
          Email Address
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="sir.larry@novalife.health"
          className="mt-2 w-full rounded-lg border border-[#E6E2D8] bg-white px-4 py-3 text-sm text-[#0F1A14] outline-none transition focus:border-[#10281E]"
        />
      </div>

      <div>
        <label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wider text-[#59665F]">
          Password
        </label>
        <input
          id="password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••••••"
          className="mt-2 w-full rounded-lg border border-[#E6E2D8] bg-white px-4 py-3 text-sm text-[#0F1A14] outline-none transition focus:border-[#10281E]"
        />
      </div>

      {error && (
        <div className="rounded-lg border border-[#A82630]/25 bg-[#FBEFEF] px-4 py-3 text-sm text-[#A82630]">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-full bg-[#10281E] px-6 py-3.5 text-sm font-semibold text-[#F6F4EF] transition hover:bg-[#193B2D] disabled:opacity-60"
      >
        {loading ? 'Signing in…' : 'Sign In to NovaLife'}
      </button>
    </form>
  );
}
