import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { getAdminSupabaseClient } from '@/lib/supabase/admin';
import { getProgramCoverImage } from '@/lib/media';

export const dynamic = 'force-dynamic';

interface ProgramDetailProps {
  params: Promise<{ id: string }>;
}

export default async function ProgramDetailPage({ params }: ProgramDetailProps) {
  const { id } = await params;
  const supabase = getAdminSupabaseClient();

  const { data: program } = await supabase
    .from('programs')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (!program) {
    notFound();
  }

  const phasesRes = program.latest_version_id
    ? await supabase
        .from('program_phases')
        .select('*')
        .eq('program_version_id', program.latest_version_id)
        .order('phase_index')
    : { data: [] };

  const highlights: string[] = Array.isArray(program.highlights) ? program.highlights : [];
  const peptides: any[] = Array.isArray(program.peptides) ? program.peptides : [];
  const phases = phasesRes.data ?? [];

  return (
    <div className="min-h-screen bg-[#F6F4EF]">
      <SiteHeader />

      <main className="mx-auto max-w-5xl px-6 py-14">
        <Link
          href="/programs"
          className="inline-flex items-center gap-2 text-sm text-[#59665F] hover:text-[#10281E]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Programs
        </Link>

        <div className="mt-8 grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#24825A]">
              {program.category} · {program.duration_weeks} Weeks
            </p>
            <h1 className="mt-3 font-serif text-4xl text-[#10281E]">{program.title}</h1>
            <p className="mt-2 text-base text-[#394840]">{program.subtitle}</p>

            <div className="mt-8 aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#EFECE5]">
              <img
                src={getProgramCoverImage(program.id, program.category)}
                alt={program.title}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="mt-10 border-t border-[#E6E2D8] pt-8">
              <h2 className="font-serif text-2xl text-[#10281E]">Clinical Overview</h2>
              <p className="mt-3 text-sm leading-relaxed text-[#394840]">{program.summary}</p>
            </div>

            {highlights.length > 0 && (
              <div className="mt-8 border-t border-[#E6E2D8] pt-8">
                <h2 className="font-serif text-2xl text-[#10281E]">Program Highlights</h2>
                <ul className="mt-4 space-y-2.5 text-sm text-[#394840]">
                  {highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#24825A]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {phases.length > 0 && (
              <div className="mt-8 border-t border-[#E6E2D8] pt-8">
                <h2 className="font-serif text-2xl text-[#10281E]">Protocol Phases</h2>
                <div className="mt-4 space-y-4">
                  {phases.map((phase: any) => (
                    <div key={phase.id} className="border-l-2 border-[#D4AF6A] pl-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#59665F]">
                        Days {phase.start_day}–{phase.end_day}
                      </p>
                      <p className="mt-1 font-medium text-[#10281E]">{phase.title}</p>
                      <p className="mt-1 text-sm text-[#59665F]">{phase.goal}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <aside className="lg:col-span-5">
            <div className="sticky top-24 rounded-xl border border-[#E6E2D8] bg-white p-7">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#59665F]">
                Target Audience
              </p>
              <p className="mt-1 text-sm font-medium text-[#10281E]">{program.target_audience}</p>

              <div className="mt-6 grid grid-cols-2 gap-4 border-y border-[#E6E2D8] py-5 text-sm">
                <div>
                  <p className="text-xs text-[#59665F]">Duration</p>
                  <p className="mt-0.5 font-semibold text-[#10281E]">{program.duration_weeks} weeks</p>
                </div>
                <div>
                  <p className="text-xs text-[#59665F]">Home Nurse Support</p>
                  <p className="mt-0.5 font-semibold text-[#10281E]">
                    {program.includes_nurse_support ? 'Included' : 'Optional'}
                  </p>
                </div>
              </div>

              {peptides.length > 0 && (
                <div className="mt-6">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#59665F]">
                    Core Compounds ({peptides.length})
                  </p>
                  <ul className="mt-3 space-y-2 text-sm text-[#394840]">
                    {peptides.map((pep: any, idx: number) => (
                      <li key={`${pep.name}-${idx}`} className="flex items-center justify-between">
                        <span className="font-medium text-[#10281E]">{pep.name}</span>
                        <span className="text-xs text-[#59665F]">{pep.dosage}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Link
                href={`/book?program=${encodeURIComponent(program.id)}`}
                className="mt-8 flex w-full items-center justify-center gap-2 rounded-full bg-[#10281E] px-6 py-3.5 text-sm font-semibold text-[#F6F4EF] transition hover:bg-[#193B2D]"
              >
                Book Consultation for This Program
                <ArrowRight className="h-4 w-4" />
              </Link>
              <p className="mt-3 text-center text-xs text-[#59665F]">
                Clinician review required prior to peptide dispensing.
              </p>
            </div>
          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
