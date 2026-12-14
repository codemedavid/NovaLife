'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ShieldCheck, ShieldAlert } from 'lucide-react';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

interface OAuthConsentClientProps {
  authorizationId: string;
  userEmail: string;
  userFullName: string;
  userRole: string;
  isProvider: boolean;
}

interface ConsentDetails {
  clientName: string;
  clientUri?: string;
  redirectUri: string;
  scopes: string[];
}

export function OAuthConsentClient({
  authorizationId,
  userEmail,
  userFullName,
  userRole,
  isProvider,
}: OAuthConsentClientProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState<'approve' | 'deny' | null>(null);
  const [details, setDetails] = useState<ConsentDetails | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadDetails() {
      try {
        const supabase = createBrowserSupabaseClient();
        const { data, error: detailsErr } =
          await supabase.auth.oauth.getAuthorizationDetails(authorizationId);

        if (!active) return;

        if (detailsErr || !data) {
          setError(
            detailsErr?.message ||
              'Unable to load OAuth authorization request. Ensure OAuth 2.1 Server is enabled in Supabase Auth.',
          );
          setLoading(false);
          return;
        }

        // User has already granted consent previously -> redirect immediately
        if (!('authorization_id' in data)) {
          window.location.href = data.redirect_url;
          return;
        }

        setDetails({
          clientName: data.client?.name || 'Connected AI Assistant',
          clientUri: data.client?.uri,
          redirectUri: data.redirect_uri,
          scopes: (data.scope || '').split(/\s+/).filter(Boolean),
        });
        setLoading(false);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to inspect OAuth request');
        setLoading(false);
      }
    }

    loadDetails();
    return () => {
      active = false;
    };
  }, [authorizationId]);

  async function handleDecision(decision: 'approve' | 'deny') {
    setSubmitting(decision);
    setError(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const res =
        decision === 'approve'
          ? await supabase.auth.oauth.approveAuthorization(authorizationId, {
              skipBrowserRedirect: true,
            })
          : await supabase.auth.oauth.denyAuthorization(authorizationId, {
              skipBrowserRedirect: true,
            });

      if (res.error || !res.data?.redirect_url) {
        setError(res.error?.message || `Failed to ${decision} authorization`);
        setSubmitting(null);
        return;
      }

      window.location.href = res.data.redirect_url;
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to ${decision} request`);
      setSubmitting(null);
    }
  }

  async function handleSwitchAccount() {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    router.push(`/login?next=${encodeURIComponent(`/oauth/consent?authorization_id=${authorizationId}`)}`);
  }

  if (loading) {
    return (
      <div className="mt-8 rounded-xl border border-[#E6E2D8] bg-white p-8 text-sm text-[#59665F]">
        Verifying OAuth 2.1 authorization request…
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-8 rounded-xl border border-[#A82630]/25 bg-[#FBEFEF] p-6 text-sm text-[#A82630]">
        <p className="font-semibold">Authorization Error</p>
        <p className="mt-1">{error}</p>
      </div>
    );
  }

  return (
    <div className="mt-8 rounded-xl border border-[#E6E2D8] bg-white p-8 shadow-sm">
      <div className="flex items-start justify-between gap-4 border-b border-[#E6E2D8] pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#24825A]">
            OAuth 2.1 Request
          </p>
          <h2 className="mt-1 font-serif text-2xl text-[#10281E]">
            {details?.clientName}
          </h2>
          {details?.clientUri && (
            <p className="mt-1 text-xs text-[#59665F]">{details.clientUri}</p>
          )}
        </div>
        <div className="rounded-full bg-[#F2F8F4] p-2.5 text-[#10281E]">
          {isProvider ? <ShieldCheck className="h-5 w-5" /> : <ShieldAlert className="h-5 w-5 text-[#A82630]" />}
        </div>
      </div>

      <div className="mt-6 rounded-lg bg-[#F6F4EF] px-4 py-3 text-sm">
        <p className="text-xs uppercase tracking-wider text-[#59665F]">Signed in as</p>
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="font-medium text-[#0F1A14]">
            {userFullName} <span className="text-[#59665F]">({userEmail})</span>
          </p>
          <span className="rounded-full bg-[#10281E] px-2.5 py-0.5 text-xs font-medium capitalize text-[#F6F4EF]">
            {userRole}
          </span>
        </div>
      </div>

      {!isProvider ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-lg border border-[#A82630]/25 bg-[#FBEFEF] p-4 text-sm text-[#A82630]">
            <p className="font-semibold">Provider Authorization Required</p>
            <p className="mt-1">
              NovaLife MCP access is currently restricted to <strong>provider</strong> accounts. Your account role is{' '}
              <strong>{userRole}</strong>. Sign in with a provider account or deny this request.
            </p>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleSwitchAccount}
              className="flex-1 rounded-full bg-[#10281E] px-5 py-3 text-sm font-semibold text-[#F6F4EF] transition hover:bg-[#193B2D]"
            >
              Switch Account
            </button>
            <button
              type="button"
              disabled={submitting !== null}
              onClick={() => handleDecision('deny')}
              className="rounded-full border border-[#E6E2D8] px-5 py-3 text-sm font-semibold text-[#394840] transition hover:bg-[#F6F4EF]"
            >
              Deny
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#59665F]">
              Capabilities Requested via NovaLife MCP
            </p>
            <ul className="mt-3 space-y-2.5 text-sm text-[#394840]">
              {[
                'Read clinic briefing, pending intakes, client dossiers, and alerts',
                'Check calendar appointments, nurse availability, and book or update visits',
                'Create custom programs, add protocol blocks, and assign programs to clients',
                'Send real-time provider messages and qualification invite links to clients',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#24825A]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-6 text-xs text-[#59665F]">
            Every MCP tool call is logged in your clinic audit trail. You can revoke access at any time from{' '}
            <span className="font-medium text-[#10281E]">/dashboard</span>.
          </p>

          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              disabled={submitting !== null}
              onClick={() => handleDecision('approve')}
              className="flex-1 rounded-full bg-[#10281E] px-6 py-3.5 text-sm font-semibold text-[#F6F4EF] transition hover:bg-[#193B2D] disabled:opacity-60"
            >
              {submitting === 'approve' ? 'Authorizing…' : 'Approve Access'}
            </button>
            <button
              type="button"
              disabled={submitting !== null}
              onClick={() => handleDecision('deny')}
              className="rounded-full border border-[#E6E2D8] px-6 py-3.5 text-sm font-semibold text-[#394840] transition hover:bg-[#F6F4EF] disabled:opacity-60"
            >
              {submitting === 'deny' ? 'Denying…' : 'Deny'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
