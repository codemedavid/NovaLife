import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';
import { LoginForm } from '@/components/LoginForm';

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = params.next && params.next.startsWith('/') ? params.next : '/dashboard';
  const isOAuthFlow = nextPath.startsWith('/oauth/consent');

  return (
    <div className="min-h-screen bg-[#F6F4EF]">
      <SiteHeader />
      <main className="mx-auto flex max-w-md flex-col px-6 py-20">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#24825A]">
          {isOAuthFlow ? 'AI Connector Authorization' : 'NovaLife Account'}
        </p>
        <h1 className="mt-3 font-serif text-3xl text-[#10281E]">
          {isOAuthFlow ? 'Sign in to authorize your AI' : 'Sign in to NovaLife'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#59665F]">
          {isOAuthFlow
            ? 'Authenticate with your NovaLife provider credentials to review and approve MCP access.'
            : 'Access the provider portal, connected AI sessions, and incoming web bookings.'}
        </p>

        <LoginForm nextPath={nextPath} />

        <p className="mt-8 text-center text-xs text-[#59665F]">
          Looking to schedule a consultation?{' '}
          <Link href="/book" className="font-semibold text-[#10281E] underline underline-offset-4">
            Book online without an account
          </Link>
        </p>
      </main>
    </div>
  );
}
