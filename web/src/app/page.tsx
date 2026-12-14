import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { getAdminSupabaseClient } from '@/lib/supabase/admin';
import { getProgramCoverImage } from '@/lib/media';

export const dynamic = 'force-dynamic';

interface FeaturedProgram {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  durationWeeks: number;
  summary: string;
  image: string;
  isLive: boolean;
}

const FALLBACK_PROGRAMS: FeaturedProgram[] = [
  {
    id: 'executive-longevity',
    title: 'Executive Cellular Longevity',
    subtitle: 'NAD+ optimization, circadian anchoring, and quarterly biomarker panels',
    category: 'Executive Longevity',
    durationWeeks: 12,
    summary: 'Clinician-guided cellular energy and cognitive clarity built around demanding travel and work schedules.',
    image: '/images/editorial/prog-executive.jpg',
    isLive: false,
  },
  {
    id: 'metabolic-reset',
    title: 'Metabolic & Composition Reset',
    subtitle: 'Targeted peptide titration with structured high-protein nutrition',
    category: 'Metabolic Reset',
    durationWeeks: 12,
    summary: 'Physiological metabolic recalibration supervised by Sir Larry, NP with weekly telemetry check-ins.',
    image: '/images/editorial/prog-metabolic.jpg',
    isLive: false,
  },
  {
    id: 'joint-repair',
    title: 'Tissue & Joint Recovery Protocol',
    subtitle: 'BPC-157 & TB-500 clinical recovery with optional home nurse visits',
    category: 'Clinical Recovery',
    durationWeeks: 8,
    summary: 'Accelerated musculoskeletal repair and inflammation control paired with mobility guidance.',
    image: '/images/editorial/prog-joint.jpg',
    isLive: false,
  },
];

async function getFeaturedPrograms(): Promise<FeaturedProgram[]> {
  try {
    const supabase = getAdminSupabaseClient();
    const { data } = await supabase
      .from('programs')
      .select('id, title, subtitle, category, duration_weeks, summary')
      .eq('status', 'published')
      .neq('kind', 'custom')
      .order('created_at', { ascending: false })
      .limit(3);

    if (data && data.length > 0) {
      return data.map((p: any) => ({
        id: p.id,
        title: p.title,
        subtitle: p.subtitle,
        category: p.category,
        durationWeeks: p.duration_weeks,
        summary: p.summary,
        image: getProgramCoverImage(p.id, p.category),
        isLive: true,
      }));
    }
  } catch {
    // Graceful fallback if DB is unseeded
  }
  return FALLBACK_PROGRAMS;
}

export default async function HomePage() {
  const featuredPrograms = await getFeaturedPrograms();

  return (
    <div className="min-h-screen bg-[#F6F4EF] text-[#0F1A14]">
      {/* 1. Full-bleed edge-to-edge editorial hero */}
      <section className="relative h-[100svh] min-h-[620px] max-h-[900px] w-full overflow-hidden bg-[#07140F]">
        <img
          src="/images/editorial/briefing-sir-larry.jpg"
          alt="NovaLife clinical consultation environment"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07140F]/90 via-[#07140F]/60 to-[#07140F]/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07140F]/70 via-transparent to-transparent" />

        <SiteHeader variant="overlay" />

        <div className="relative z-20 mx-auto flex h-full max-w-6xl items-end px-6 pb-20 pt-24 md:items-center md:pb-12">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#D4AF6A]">
              NovaLife Concierge Medicine
            </p>
            <h1 className="mt-5 font-serif text-4xl leading-[1.08] tracking-tight text-[#F6F4EF] sm:text-5xl md:text-6xl">
              Precision longevity, delivered privately.
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-[#F6F4EF]/80">
              Clinician-prescribed peptide protocols, registered home nurses, and continuous clinical oversight in one private practice.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-5">
              <Link
                href="/book"
                className="inline-flex items-center gap-2 rounded-full bg-[#D4AF6A] px-7 py-3.5 text-sm font-semibold text-[#07140F] transition hover:bg-[#E9D3A3]"
              >
                Book a Consultation
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/programs"
                className="text-sm font-medium text-[#F6F4EF]/90 underline decoration-[#D4AF6A]/60 underline-offset-8 transition hover:text-[#F6F4EF]"
              >
                Explore Programs
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Editorial Programs Showcase */}
      <section className="mx-auto max-w-6xl px-6 py-24">
        <div className="flex flex-col justify-between gap-6 border-b border-[#E6E2D8] pb-8 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#24825A]">
              Clinical Programs
            </p>
            <h2 className="mt-3 font-serif text-3xl text-[#10281E] md:text-4xl">
              Structured protocols tailored to your physiology.
            </h2>
          </div>
          <Link
            href="/programs"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#10281E] transition hover:text-[#24825A]"
          >
            View all programs
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-14 grid gap-12 md:grid-cols-3">
          {featuredPrograms.map((program) => (
            <Link
              key={program.id}
              href={program.isLive ? `/programs/${program.id}` : '/book'}
              className="group block"
            >
              <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#EFECE5]">
                <img
                  src={program.image}
                  alt={program.title}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                />
              </div>
              <div className="mt-5 flex items-center justify-between text-xs uppercase tracking-wider text-[#59665F]">
                <span>{program.category}</span>
                <span>{program.durationWeeks} weeks</span>
              </div>
              <h3 className="mt-2 font-serif text-2xl text-[#10281E] transition group-hover:text-[#24825A]">
                {program.title}
              </h3>
              <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#59665F]">
                {program.summary}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. How Care Works */}
      <section className="border-t border-[#E6E2D8] bg-[#EFECE5]/60 py-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#24825A]">
              How NovaLife Works
            </p>
            <h2 className="mt-3 font-serif text-3xl text-[#10281E] md:text-4xl">
              Seamless care from online booking to home administration.
            </h2>
          </div>

          <div className="mt-14 grid gap-10 md:grid-cols-3">
            {[
              {
                num: '01',
                title: 'Book & Qualify Online',
                body: 'Reserve a private telehealth consultation, lab panel, or complete your clinical intake directly in the browser.',
              },
              {
                num: '02',
                title: 'Clinician-Prescribed Protocol',
                body: 'Sir Larry, NP designs your phased peptide, nutrition, and daily recovery schedule inside the NovaLife app.',
              },
              {
                num: '03',
                title: 'Home Nurse & Live Oversight',
                body: 'Dispatch registered nurses for in-home administration and message your care team directly anytime.',
              },
            ].map((step) => (
              <div key={step.num} className="border-t border-[#10281E]/20 pt-6">
                <p className="font-serif text-2xl text-[#D4AF6A]">{step.num}</p>
                <h3 className="mt-3 font-serif text-xl text-[#10281E]">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#394840]">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Final Forest CTA Band */}
      <section className="bg-[#10281E] py-24 text-[#F6F4EF]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-10 px-6 md:flex-row md:items-center">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#D4AF6A]">
              Private Membership
            </p>
            <h2 className="mt-3 font-serif text-3xl leading-tight md:text-4xl">
              Begin your longevity consultation this week.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#F6F4EF]/75">
              Appointments sync instantly with your NovaLife care team and mobile app.
            </p>
          </div>
          <Link
            href="/book"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#D4AF6A] px-8 py-4 text-sm font-semibold text-[#07140F] transition hover:bg-[#E9D3A3]"
          >
            Schedule Online Now
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
