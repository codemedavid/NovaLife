'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

interface ConnectedGrantsPanelProps {
  mcpEndpointUrl: string;
  discoveryUrl: string;
  isProvider: boolean;
}

interface GrantItem {
  clientId: string;
  clientName: string;
  scopes: string[];
  grantedAt: string;
}

export function ConnectedGrantsPanel({
  mcpEndpointUrl,
  discoveryUrl,
  isProvider,
}: ConnectedGrantsPanelProps) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [grants, setGrants] = useState<GrantItem[]>([]);
  const [loadingGrants, setLoadingGrants] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadGrants() {
      try {
        const supabase = createBrowserSupabaseClient();
        const { data } = await supabase.auth.oauth.listGrants();
        if (!active) return;
        setGrants(
          (data ?? []).map((g) => ({
            clientId: g.client.id,
            clientName: g.client.name || g.client.id,
            scopes: g.scopes ?? [],
            grantedAt: g.granted_at,
          })),
        );
      } catch {
        // OAuth server may not be toggled on in remote dashboard yet
      } finally {
        if (active) setLoadingGrants(false);
      }
    }
    loadGrants();
    return () => {
      active = false;
    };
  }, []);

  async function handleCopy(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleRevoke(clientId: string) {
    setRevokingId(clientId);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.oauth.revokeGrant({ clientId });
      if (!error) {
        setGrants((prev) => prev.filter((g) => g.clientId !== clientId));
      }
    } finally {
      setRevokingId(null);
    }
  }

  async function handleSignOut() {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* MCP Connection Endpoint */}
      <div className="rounded-xl border border-[#E6E2D8] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E2D8] pb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#24825A]" />
            <div>
              <h2 className="text-base font-semibold text-[#10281E]">OAuth 2.1 MCP Endpoint</h2>
              <p className="text-xs text-[#59665F]">
                Paste this URL into Claude.ai, ChatGPT Connectors, Cursor, or Antigravity to sign in with NovaLife.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E6E2D8] px-3.5 py-1.5 text-xs font-medium text-[#394840] hover:bg-[#F6F4EF]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <code className="flex-1 overflow-x-auto rounded-lg bg-[#F6F4EF] px-3.5 py-2.5 font-mono text-xs text-[#10281E]">
            {mcpEndpointUrl}
          </code>
          <button
            type="button"
            onClick={() => handleCopy(mcpEndpointUrl)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#10281E] px-4 py-2.5 text-xs font-semibold text-[#F6F4EF] hover:bg-[#193B2D]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy URL'}
          </button>
        </div>

        <p className="mt-3 text-xs text-[#59665F]">
          Discovery metadata:{' '}
          <a href={discoveryUrl} target="_blank" rel="noreferrer" className="underline">
            {discoveryUrl}
          </a>
        </p>

        {!isProvider && (
          <div className="mt-4 rounded-lg border border-[#A82630]/25 bg-[#FBEFEF] px-4 py-3 text-xs text-[#A82630]">
            Your account does not currently have the <strong>provider</strong> role in <code>user_profiles</code>, so OAuth MCP requests will be blocked until promoted.
          </div>
        )}
      </div>

      {/* Connected AI Assistants */}
      <div className="rounded-xl border border-[#E6E2D8] bg-white p-6">
        <h2 className="text-base font-semibold text-[#10281E]">Connected AI Assistants</h2>
        <p className="mt-1 text-xs text-[#59665F]">
          Active OAuth 2.1 grants authorized by your NovaLife account.
        </p>

        {loadingGrants ? (
          <p className="mt-4 text-xs text-[#59665F]">Checking authorized AI clients…</p>
        ) : grants.length === 0 ? (
          <p className="mt-4 rounded-lg bg-[#F6F4EF] px-4 py-3 text-xs text-[#59665F]">
            No AI clients connected via OAuth yet. Connect Claude, ChatGPT, or Cursor using the endpoint above.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[#E6E2D8]">
            {grants.map((grant) => (
              <li key={grant.clientId} className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-medium text-[#10281E]">{grant.clientName}</p>
                  <p className="text-xs text-[#59665F]">
                    Granted {new Date(grant.grantedAt).toLocaleDateString()} · Scopes:{' '}
                    {grant.scopes.join(', ') || 'default'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={revokingId === grant.clientId}
                  onClick={() => handleRevoke(grant.clientId)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#A82630]/30 px-3 py-1.5 text-xs font-medium text-[#A82630] hover:bg-[#FBEFEF] disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {revokingId === grant.clientId ? 'Revoking…' : 'Revoke'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
