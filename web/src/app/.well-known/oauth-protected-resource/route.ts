import { NextResponse } from 'next/server';
import { getSiteUrl } from '@/lib/supabase/admin';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, authorization, accept',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

/**
 * RFC 9728 OAuth 2.0 Protected Resource Metadata for MCP OAuth 2.1 discovery.
 * AI clients (Claude.ai, ChatGPT Connectors, Cursor, MCP Inspector) fetch this URL
 * after receiving a 401 WWW-Authenticate header from /api/mcp.
 */
export async function GET(req: Request) {
  const siteUrl = getSiteUrl(req);
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');

  const metadata = {
    resource: `${siteUrl}/api/mcp`,
    authorization_servers: supabaseUrl ? [`${supabaseUrl}/auth/v1`] : [],
    bearer_methods_supported: ['header'],
    scopes_supported: ['openid', 'profile', 'email'],
    resource_name: 'NovaLife Clinical MCP',
    resource_documentation: `${siteUrl}/dashboard`,
  };

  return NextResponse.json(metadata, {
    status: 200,
    headers: {
      ...corsHeaders,
      'Cache-Control': 'public, max-age=300',
    },
  });
}
