import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SiteHeader } from '@/components/SiteHeader';
import { ConnectedGrantsPanel } from '@/components/ConnectedGrantsPanel';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getAdminSupabaseClient, getSiteUrl } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?next=/dashboard');
  }

  const admin = getAdminSupabaseClient();
  const [profileRes, clientsRes, apptsRes, programsRes, auditRes] = await Promise.all([
    admin.from('user_profiles').select('*').eq('id', user.id).maybeSingle(),
    admin.from('clients').select('id, full_name, status, invite_code, joined_at').order('joined_at', { ascending: false }).limit(20),
    admin.from('appointments').select('*').in('status', ['scheduled', 'en_route']).order('created_at', { ascending: false }).limit(15),
    admin.from('programs').select('id, title, status').eq('status', 'published'),
    admin.from('mcp_audit_logs').select('*').order('created_at', { ascending: false }).limit(20),
  ]);

  const profile = profileRes.data;
  const role = profile?.role ?? 'client';
  const isProvider = role === 'provider';
  const clients = clientsRes.data ?? [];
  const appointments = apptsRes.data ?? [];
  const programs = programsRes.data ?? [];
  const auditLogs = auditRes.error ? [] : (auditRes.data ?? []);

  const siteUrl = getSiteUrl();
  const mcpEndpointUrl = `${siteUrl}/api/mcp`;
  const discoveryUrl = `${siteUrl}/.well-known/oauth-protected-resource`;

  const pendingReviews = clients.filter((c: any) => c.status === 'pending_review').length;

  return (
    <div className="min-h-screen bg-[#F6F4EF]">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6E2D8] pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#24825A]">
              Provider Operations
            </p>
            <h1 className="mt-1 font-serif text-3xl text-[#10281E]">
              {profile?.full_name || user.email}
            </h1>
            <p className="mt-1 text-xs text-[#59665F]">
              Role: <span className="font-semibold capitalize text-[#10281E]">{role}</span> · {user.email}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/book"
              className="rounded-full border border-[#E6E2D8] bg-white px-4 py-2 text-xs font-semibold text-[#10281E] hover:bg-[#EFECE5]"
            >
              Open Booking Page
            </Link>
            <Link
              href="/programs"
              className="rounded-full bg-[#10281E] px-4 py-2 text-xs font-semibold text-[#F6F4EF] hover:bg-[#193B2D]"
            >
              Public Catalog
            </Link>
          </div>
        </div>

        {/* Operational KPIs */}
        <section className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: 'Total Clients', value: clients.length },
            { label: 'Pending Intakes', value: pendingReviews },
            { label: 'Upcoming Visits', value: appointments.length },
            { label: 'Published Programs', value: programs.length },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-xl border border-[#E6E2D8] bg-white px-5 py-4">
              <p className="text-xs text-[#59665F]">{kpi.label}</p>
              <p className="mt-1 font-serif text-2xl text-[#10281E]">{kpi.value}</p>
            </div>
          ))}
        </section>

        {/* OAuth MCP Panel */}
        <section className="mt-8">
          <ConnectedGrantsPanel
            mcpEndpointUrl={mcpEndpointUrl}
            discoveryUrl={discoveryUrl}
            isProvider={isProvider}
          />
        </section>

        {/* Upcoming Appointments */}
        <section className="mt-8 rounded-xl border border-[#E6E2D8] bg-white p-6">
          <h2 className="text-base font-semibold text-[#10281E]">Upcoming Calendar & Web Bookings</h2>
          {appointments.length === 0 ? (
            <p className="mt-3 text-xs text-[#59665F]">
              No scheduled visits yet. Appointments booked on /book or via MCP appear here live.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E6E2D8] text-[#59665F]">
                  <tr>
                    <th className="pb-2.5 font-medium">Client</th>
                    <th className="pb-2.5 font-medium">Appointment</th>
                    <th className="pb-2.5 font-medium">Date & Time</th>
                    <th className="pb-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E2D8]">
                  {appointments.map((a: any) => (
                    <tr key={a.id}>
                      <td className="py-3 font-medium text-[#10281E]">{a.client_name}</td>
                      <td className="py-3 text-[#394840]">{a.title}</td>
                      <td className="py-3 text-[#394840]">
                        {a.date_label} · {a.time_slot}
                      </td>
                      <td className="py-3">
                        <span className="rounded-full bg-[#F2F8F4] px-2.5 py-0.5 font-medium capitalize text-[#24825A]">
                          {a.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* MCP AI Activity Audit Log */}
        <section className="mt-8 rounded-xl border border-[#E6E2D8] bg-white p-6">
          <h2 className="text-base font-semibold text-[#10281E]">Recent AI / MCP Activity Log</h2>
          {auditLogs.length === 0 ? (
            <p className="mt-3 text-xs text-[#59665F]">
              No MCP tool invocations logged yet. Once an AI assistant calls tools through /api/mcp, every action is audited here.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E6E2D8] text-[#59665F]">
                  <tr>
                    <th className="pb-2.5 font-medium">Time</th>
                    <th className="pb-2.5 font-medium">Tool</th>
                    <th className="pb-2.5 font-medium">Actor</th>
                    <th className="pb-2.5 font-medium">Status</th>
                    <th className="pb-2.5 font-medium">Transport</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E2D8]">
                  {auditLogs.map((log: any) => (
                    <tr key={log.id}>
                      <td className="py-2.5 text-[#59665F]">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 font-mono font-medium text-[#10281E]">{log.tool_name}</td>
                      <td className="py-2.5 text-[#394840]">{log.actor_email || log.actor_user_id}</td>
                      <td className="py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${
                            log.status === 'ok'
                              ? 'bg-[#F2F8F4] text-[#24825A]'
                              : 'bg-[#FBEFEF] text-[#A82630]'
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-[#59665F]">{log.transport}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
