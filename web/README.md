# NovaLife Web Platform & OAuth 2.1 MCP Server

Next.js App Router application (`web/`) for **NovaLife**, providing:
- **Public Clinic Info & Live Programs Catalog** (`/`, `/programs`, `/programs/[id]`)
- **Online Booking Wizard** (`/book` -> syncs directly to Supabase `clients`, `appointments`, and `message_threads`)
- **Web Clinical Qualification Intake** (`/qualify/[token]`)
- **OAuth 2.1 Authorization Consent UI** (`/login`, `/oauth/consent`)
- **OAuth 2.1-Protected Streamable HTTP MCP Server** (`/api/mcp` + `/.well-known/oauth-protected-resource`)
- **Provider Operations Portal** (`/dashboard` — connected AI grants, bookings, and `mcp_audit_logs`)

## Local Development

```bash
cd web
npm install
npm run dev
```

Visit `http://localhost:3000`.

## Deploying to Vercel

1. Import this repository in Vercel and set **Root Directory** to `web`.
   *(Vercel automatically resolves the local `@novalife/core` package if you set Install Command to `cd ../packages/novalife-core && npm install && npm run build && cd ../../web && npm install`, or use pnpm/npm workspaces.)*
2. Add Environment Variables in Vercel:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_SITE_URL` (e.g., `https://novalife.health` or your `.vercel.app` domain)
3. Enable **Supabase Auth OAuth 2.1 Server**:
   - In Supabase Dashboard -> **Authentication -> OAuth Server**:
     - Enable **OAuth 2.1 Server**
     - Enable **Dynamic Client Registration**
     - Set **Site URL** to your Vercel domain (e.g., `https://novalife.health`)
     - Set **Authorization Path** to `/oauth/consent`
4. Push the new migration (`supabase db push`) so `mcp_audit_logs` and `booking_availability` exist on your remote Supabase database.
5. Connect any OAuth-compatible AI client (Claude.ai, ChatGPT Connectors, Cursor, Antigravity) to:
   - `https://<your-domain>/api/mcp`
   - Click **Connect**, sign in with your NovaLife `provider` account, and click **Approve Access**.
