# NovaLife MCP Server

Operate your **NovaLife** clinic directly from any MCP-compatible AI assistant (Claude Desktop, Cursor, Antigravity, Claude.ai, ChatGPT, etc.) as **Sir Larry, NP (Provider)**.

## What You Can Ask Your AI

- **Check what's happening / what to do:** *"What do I need to do today?"*, *"Who is waiting for intake approval?"*, *"Do I have any unread client messages or low peptide vials?"*
- **Check & manage the calendar:** *"What appointments do I have coming up?"*, *"Book a home nurse NAD+ injection for Elena tomorrow at 10:00 AM with Maya and notify her in chat."*
- **Create & send programs:** *"Create an 8-week Executive Recovery program with BPC-157, daily morning sunlight, and evening sleep check-ins, then assign it to Marcus and send him a welcome message."*
- **Message clients & send invites:** *"Send Marcus a message asking how his energy feels after Week 1."*, *"Send a qualification invite for Metabolic Reset to Jordan Lee."*

---

## Available MCP Tools (19)

| Category | Tools |
|---|---|
| **Clinic Briefing & Clients** | `get_clinic_briefing`, `list_clients`, `get_client_details`, `approve_client`, `update_client_note` |
| **Calendar & Appointments** | `list_appointments`, `list_nurses`, `schedule_appointment`, `update_appointment` |
| **Programs & Assignments** | `list_programs`, `get_program_details`, `create_program`, `add_program_block`, `assign_program_to_client`, `unassign_program_from_client` |
| **Messaging & Invites** | `list_message_threads`, `get_thread_messages`, `send_message_to_client`, `send_qualification_invite` |

Plus 2 built-in MCP prompts: `daily-clinic-briefing` and `design-and-send-program`.

---

## Option 1: Local Stdio MCP Server (Claude Desktop, Cursor, Antigravity)

The local server reads Supabase credentials automatically from the repo's `.env.local` (or environment variables `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` / `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).

### Build & Verify

```bash
cd mcp-server
npm install
npm run build
npm run test:smoke
```

### Connect to Claude Desktop

Add this to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "novalife": {
      "command": "node",
      "args": ["/Users/codemedavid/Documents/novalife-v2/mcp-server/dist/index.js"]
    }
  }
}
```

### Connect to Cursor / Claude Code / Workspace Agents

Already configured in the repository's `.mcp.json` under `"novalife"`.

---

## Option 2: Remote HTTP MCP Server (Supabase Edge Function)

The remote Streamable HTTP MCP server lives in `supabase/functions/novalife-mcp/` and can be connected to web/mobile AI clients (Claude.ai, ChatGPT custom MCP, remote Cursor).

### 1. Set an API token secret (recommended)

```bash
supabase secrets set NOVALIFE_MCP_TOKEN="your-long-random-secret-token" --project-ref xkbqocorkmqkgguovpvg
```

### 2. Deploy the Edge Function

```bash
supabase functions deploy novalife-mcp --no-verify-jwt --project-ref xkbqocorkmqkgguovpvg
```

### 3. Connect Your Remote AI Client

- **Endpoint URL:** `https://xkbqocorkmqkgguovpvg.supabase.co/functions/v1/novalife-mcp`
- **Transport:** Streamable HTTP (`POST`)
- **Auth Header (if `NOVALIFE_MCP_TOKEN` is set):** `Authorization: Bearer <your-long-random-secret-token>`

### Keeping Local & Edge Function in Sync

Whenever you edit `mcp-server/src/novalifeService.ts` or `mcp-server/src/registerTools.ts`, run:

```bash
cd mcp-server && npm run sync:edge && npm run build
```
