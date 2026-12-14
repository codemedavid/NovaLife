import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { NovaLifeService, registerNovaLifeTools } from '@novalife/core';
import { authenticateMcpRequest } from '@/lib/mcpAuth';
import { getAdminSupabaseClient, getSiteUrl } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers':
    'authorization, content-type, accept, mcp-session-id, mcp-protocol-version, x-api-key',
  'Access-Control-Expose-Headers':
    'www-authenticate, mcp-session-id, mcp-protocol-version',
};

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(corsHeaders)) {
    if (!headers.has(k)) {
      headers.set(k, v);
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

async function handleMcp(req: Request): Promise<Response> {
  const siteUrl = getSiteUrl(req);
  const resourceMetadataUrl = `${siteUrl}/.well-known/oauth-protected-resource`;

  // Lightweight health check when visited directly in browser without SSE Accept header
  if (
    req.method === 'GET' &&
    !(req.headers.get('accept') ?? '').includes('text/event-stream') &&
    !req.headers.get('authorization')
  ) {
    return withCors(
      Response.json({
        name: 'novalife-mcp',
        version: '2.0.0',
        transport: 'streamable-http',
        auth: 'oauth2.1',
        resourceMetadataUrl,
        status: 'ok',
      }),
    );
  }

  const authResult = await authenticateMcpRequest(req);
  if (!authResult.ok) {
    const headers: Record<string, string> = {
      ...corsHeaders,
      'Content-Type': 'application/json',
    };
    if (authResult.status === 401) {
      headers['WWW-Authenticate'] =
        `Bearer resource_metadata="${resourceMetadataUrl}", error="${authResult.error}", error_description="${authResult.errorDescription}"`;
    }
    return new Response(
      JSON.stringify({
        error: authResult.error,
        error_description: authResult.errorDescription,
        resource_metadata: resourceMetadataUrl,
      }),
      {
        status: authResult.status,
        headers,
      },
    );
  }

  try {
    const adminSupabase = getAdminSupabaseClient();
    const service = new NovaLifeService(adminSupabase, {
      actor: authResult.actor,
      siteUrl,
    });

    const server = new McpServer({
      name: 'novalife-mcp',
      version: '2.0.0',
    });

    registerNovaLifeTools(server, service, {
      transportLabel: `nextjs-${authResult.authMode}`,
    });

    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    await server.connect(transport);
    const response = await transport.handleRequest(req);
    return withCors(response);
  } catch (err) {
    console.error('[novalife-web-mcp] Request failed:', err);
    return withCors(
      Response.json(
        {
          error: 'server_error',
          error_description: err instanceof Error ? err.message : 'Internal server error',
        },
        { status: 500 },
      ),
    );
  }
}

export async function GET(req: Request) {
  return handleMcp(req);
}

export async function POST(req: Request) {
  return handleMcp(req);
}

export async function DELETE(req: Request) {
  return handleMcp(req);
}
