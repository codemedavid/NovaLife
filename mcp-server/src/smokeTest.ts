import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverEntry = path.resolve(__dirname, '..', 'dist', 'index.js');

async function main() {
  const transport = new StdioClientTransport({
    command: 'node',
    args: [serverEntry],
  });

  const client = new Client({
    name: 'novalife-mcp-smoke-test',
    version: '1.0.0',
  });

  await client.connect(transport);

  try {
    const toolsResult = await client.listTools();
    console.log(`Registered tools (${toolsResult.tools.length}):`);
    console.log(' ', toolsResult.tools.map((t) => t.name).join(', '));

    const promptsResult = await client.listPrompts();
    console.log(`Registered prompts (${promptsResult.prompts.length}):`);
    console.log(' ', promptsResult.prompts.map((p) => p.name).join(', '));

    const readOnlyCalls: Array<{ name: string; args: Record<string, unknown> }> = [
      { name: 'get_clinic_briefing', args: {} },
      { name: 'list_clients', args: {} },
      { name: 'list_appointments', args: { status: 'upcoming' } },
      { name: 'list_programs', args: {} },
      { name: 'list_message_threads', args: {} },
      { name: 'list_nurses', args: {} },
    ];

    for (const call of readOnlyCalls) {
      const res = await client.callTool({ name: call.name, arguments: call.args });
      if (res.isError) {
        throw new Error(`Tool ${call.name} returned an error: ${JSON.stringify(res.content)}`);
      }
      const firstContent = Array.isArray(res.content) ? res.content[0] : undefined;
      const text = firstContent && 'text' in firstContent ? String(firstContent.text) : '';
      const parsed = JSON.parse(text);
      const summary = Array.isArray(parsed)
        ? `${parsed.length} item(s)`
        : JSON.stringify(parsed.summaryCounts ?? Object.keys(parsed));
      console.log(`✓ ${call.name} -> ${summary}`);
    }

    console.log('\nAll MCP smoke checks passed!');
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error('Smoke test failed:', err);
  process.exit(1);
});
