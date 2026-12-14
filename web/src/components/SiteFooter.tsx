import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="border-t border-[#E6E2D8] bg-[#F6F4EF]">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-8 px-6 py-12 md:flex-row md:items-center">
        <div>
          <p className="font-serif text-lg text-[#10281E]">NovaLife</p>
          <p className="mt-1 text-sm text-[#59665F]">
            Concierge longevity medicine, clinician-guided peptides, and home nursing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-[#394840]">
          <Link href="/programs" className="hover:text-[#10281E]">
            Programs
          </Link>
          <Link href="/book" className="hover:text-[#10281E]">
            Book Online
          </Link>
          <Link href="/dashboard" className="hover:text-[#10281E]">
            Provider Portal
          </Link>
          <Link href="/login" className="hover:text-[#10281E]">
            Sign In
          </Link>
        </div>
      </div>
    </footer>
  );
}
