import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { getAdminSupabaseClient } from '@/lib/supabase/admin';
import { getProgramCoverImage } from '@/lib/media';

export const dynamic = 'force-dynamic';

export default async function ProgramsPage() {
  const supabase = getAdminSupabaseClient();
  const { data: programs } = await supabase
    .from('programs')
    .select('*')
    .eq('status', 'published')
    .neq('kind', 'custom')
    .order('created_at', { ascending: false });

  const list = programs ?? [];

  return (
    <div className="min-h-screen bg-[#F6F4EF]">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-2xl border-b border-[#E6E2D8] pb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#24825A]">
            NovaLife Catalog
          </p>
          <h1 className="mt-3 font-serif text-4xl text-[#10281E]">Clinical & Longevity Programs</h1>
          <p className="mt-3 text-sm leading-relaxed text-[#59665F]">
            Live programs published by Sir Larry, NP. Select any protocol to inspect phases and schedule your kickoff consultation.
          </p>
        </div>

        {list.length === 0 ? (
          <div className="mt-14 rounded-xl border border-[#E6E2D8] bg-white p-10">
            <h2 className="font-serif text-2xl text-[#10281E]">Custom Concierge Programs Available</h2>
            <p className="mt-2 max-w-xl text-sm text-[#59665F]">
              No public catalog programs are published in Supabase yet—programs created via the NovaLife app or your AI MCP server will appear here automatically.
            </p>
            <Link
              href="/book"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#10281E] px-6 py-3 text-sm font-semibold text-[#F6F4EF]"
            >
              Book a Private Consultation
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="mt-12 grid gap-12 md:grid-cols-2 lg:grid-cols-3">
            {list.map((program: any) => (
              <Link
                key={program.id}
                href={`/programs/${program.id}`}
                className="group flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#EFECE5]">
                  <img
                    src={getProgramCoverImage(program.id, program.category)}
                    alt={program.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="mt-4 flex items-center justify-between text-xs uppercase tracking-wider text-[#59665F]">
                  <span>{program.category}</span>
                  <span>{program.duration_weeks} weeks</span>
                </div>
                <h2 className="mt-2 font-serif text-2xl text-[#10281E] transition group-hover:text-[#24825A]">
                  {program.title}
                </h2>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#59665F]">
                  {program.summary}
                </p>
                <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#10281E]">
                  View protocol
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
