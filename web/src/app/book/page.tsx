import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { BookingWizard } from '@/components/BookingWizard';

interface BookPageProps {
  searchParams: Promise<{ program?: string }>;
}

export default async function BookPage({ searchParams }: BookPageProps) {
  const params = await searchParams;

  return (
    <div className="min-h-screen bg-[#F6F4EF]">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-6 py-14">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#24825A]">
              Online Booking
            </p>
            <h1 className="mt-3 font-serif text-4xl leading-tight text-[#10281E]">
              Reserve your private visit.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#59665F]">
              Choose a telehealth consultation, concierge home nurse visit, or baseline lab panel. Your booking syncs instantly to your NovaLife care team.
            </p>

            <div className="mt-8 overflow-hidden rounded-xl bg-[#EFECE5]">
              <img
                src="/images/editorial/portrait-sir-larry.jpg"
                alt="Sir Larry, NP"
                className="aspect-[4/3] w-full object-cover object-top"
              />
              <div className="border-t border-[#E6E2D8] bg-white p-4">
                <p className="font-serif text-base text-[#10281E]">Sir Larry, NP</p>
                <p className="text-xs text-[#59665F]">Lead Longevity & Peptide Clinician</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8">
            <BookingWizard initialProgramId={params.program} />
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
