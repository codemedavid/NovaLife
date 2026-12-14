import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { WebQualificationClient } from '@/components/WebQualificationClient';

interface QualifyPageProps {
  params: Promise<{ token: string }>;
}

export default async function QualifyPage({ params }: QualifyPageProps) {
  const { token } = await params;

  return (
    <div className="min-h-screen bg-[#F6F4EF]">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-6 py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#24825A]">
          Private Clinical Intake
        </p>
        <h1 className="mt-2 font-serif text-3xl text-[#10281E]">Complete Your Qualification</h1>
        <p className="mt-2 text-sm text-[#59665F]">
          Your responses are reviewed privately by Sir Larry, NP before prescribing or activating your protocol.
        </p>
        <div className="mt-8">
          <WebQualificationClient token={token} />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
