import Link from 'next/link';
import { redirect } from 'next/navigation';
import { canRoleConnectMcp, type NovaLifeRole } from '@novalife/core';
import { SiteHeader } from '@/components/SiteHeader';
import { OAuthConsentClient } from '@/components/OAuthConsentClient';
import { createServerSupabaseClient } from '@/lib/supabase/server';

interface ConsentPageProps {
  searchParams: Promise<{ authorization_id?: string }>;
}

export default async function OAuthConsentPage({ searchParams }: ConsentPageProps) {
  const params = await searchParams;
  const authorizationId = params.authorization_id?.trim();

  if (!authorizationId) {
    return (
      <div className="min-h-screen bg-[#F6F4EF]">
        <SiteHeader />
        <main className="mx-auto max-w-lg px-6 py-20">
          <h1 className="font-serif text-3xl text-[#10281E]">Missing Authorization Request</h1>
          <p className="mt-3 text-sm text-[#59665F]">
            This page is opened automatically by AI clients (Claude.ai, ChatGPT, Cursor) during the OAuth 2.1 MCP connection flow.
          </p>
          <Link
            href="/dashboard"
            className="mt-6 inline-block rounded-full bg-[#10281E] px-5 py-2.5 text-sm font-semibold text-[#F6F4EF]"
          >
            Go to Provider Portal
          </Link>
        </main>
      </div>
    );
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const returnTo = `/oauth/consent?authorization_id=${encodeURIComponent(authorizationId)}`;
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('full_name, email, role')
    .eq('id', user.id)
    .maybeSingle();

  const role = (profile?.role as NovaLifeRole) ?? 'client';
  const isProvider = canRoleConnectMcp(role);

  return (
    <div className="min-h-screen bg-[#F6F4EF]">
      <SiteHeader />
      <main className="mx-auto max-w-lg px-6 py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#24825A]">
          NovaLife Clinical MCP
        </p>
        <h1 className="mt-2 font-serif text-3xl text-[#10281E]">Authorize AI Assistant</h1>
        <p className="mt-2 text-sm text-[#59665F]">
          Review the connection request before granting access to your NovaLife clinic workspace.
        </p>

        <OAuthConsentClient
          authorizationId={authorizationId}
          userEmail={profile?.email || user.email || ''}
          userFullName={profile?.full_name || user.email || 'NovaLife User'}
          userRole={role}
          isProvider={isProvider}
        />
      </main>
    </div>
  );
}
