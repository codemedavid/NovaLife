#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createClient } from '@supabase/supabase-js';
import { NovaLifeService, registerNovaLifeTools } from '@novalife/core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..');

dotenv.config({ path: path.join(repoRoot, '.env.local'), quiet: true } as any);
dotenv.config({ path: path.join(repoRoot, '.env'), quiet: true } as any);
dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true } as any);

const supabaseUrl =
  process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  '';
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || process.env.NOVALIFE_SITE_URL || 'http://localhost:3000';

if (!supabaseUrl || !supabaseKey) {
  console.error(
    '[novalife-mcp] Missing Supabase credentials. Set SUPABASE_URL (or EXPO_PUBLIC_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY / EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

const service = new NovaLifeService(supabase, { siteUrl });

const server = new McpServer({
  name: 'novalife-mcp',
  version: '1.1.0',
});

registerNovaLifeTools(server, service, { transportLabel: 'stdio' });

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[novalife-mcp] Local stdio MCP server running (connected to Supabase).');
}

main().catch((err) => {
  console.error('[novalife-mcp] Fatal startup error:', err);
  process.exit(1);
});
