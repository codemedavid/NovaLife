import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { createClient } from '@supabase/supabase-js';
import { NovaLifeService } from './novalifeService.ts';
import { registerNovaLifeTools } from './registerTools.ts';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, accept, mcp-session-id, mcp-protocol-version, x-api-key',
  'Access-Control-Expose-Headers': 'mcp-session-id, mcp-protocol-version',
};

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders)) {
    if (!headers.has(key)) {
      headers.set(key, value);
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function isAuthorized(req: Request): boolean {
  const expectedToken = Deno.env.get('NOVALIFE_MCP_TOKEN')?.trim();
  if (!expectedToken) {
    return true;
  }

  const authHeader = req.headers.get('authorization')?.trim() ?? '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const apiKey = req.headers.get('x-api-key')?.trim() ?? '';

  return bearerToken === expectedToken || apiKey === expectedToken;
}

function createServerInstance(): McpServer {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseKey =
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '';

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in Edge Function environment.');
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const service = new NovaLifeService(supabase);
  const server = new McpServer({
    name: 'novalife-mcp',
    version: '1.0.0',
  });
  registerNovaLifeTools(server, service);
  return server;
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  // Lightweight health check on GET without MCP Accept header
  if (req.method === 'GET' && !(req.headers.get('accept') ?? '').includes('text/event-stream')) {
    return withCors(
      Response.json({
        name: 'novalife-mcp',
        version: '1.0.0',
        status: 'ok',
        transport: 'streamable-http',
        authRequired: Boolean(Deno.env.get('NOVALIFE_MCP_TOKEN')?.trim()),
      }),
    );
  }

  if (!isAuthorized(req)) {
    return withCors(
      Response.json(
        { error: 'Unauthorized. Provide Authorization: Bearer <NOVALIFE_MCP_TOKEN>.' },
        { status: 401 },
      ),
    );
  }

  try {
    const server = createServerInstance();
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    await server.connect(transport);
    const response = await transport.handleRequest(req);
    return withCors(response);
  } catch (err) {
    console.error('[novalife-mcp-edge] Request error:', err);
    return withCors(
      Response.json(
        { error: err instanceof Error ? err.message : 'Internal server error' },
        { status: 500 },
      ),
    );
  }
});
