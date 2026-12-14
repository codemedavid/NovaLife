import Link from 'next/link';

interface SiteHeaderProps {
  variant?: 'overlay' | 'solid';
}

export function SiteHeader({ variant = 'solid' }: SiteHeaderProps) {
  const isOverlay = variant === 'overlay';

  return (
    <header
      className={
        isOverlay
          ? 'absolute inset-x-0 top-0 z-30 border-b border-white/15 bg-[#07140F]/30 backdrop-blur-md'
          : 'sticky top-0 z-30 border-b border-[#E6E2D8] bg-[#F6F4EF]/90 backdrop-blur-md'
      }
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              isOverlay ? 'bg-[#D4AF6A]' : 'bg-[#10281E]'
            }`}
          />
          <span
            className={`font-serif text-xl tracking-tight ${
              isOverlay ? 'text-[#F6F4EF]' : 'text-[#10281E]'
            }`}
          >
            NovaLife
          </span>
        </Link>

        <nav className="hidden items-center gap-8 text-sm font-medium md:flex">
          <Link
            href="/programs"
            className={
              isOverlay
                ? 'text-[#F6F4EF]/85 transition hover:text-[#F6F4EF]'
                : 'text-[#394840] transition hover:text-[#10281E]'
            }
          >
            Programs
          </Link>
          <Link
            href="/book"
            className={
              isOverlay
                ? 'text-[#F6F4EF]/85 transition hover:text-[#F6F4EF]'
                : 'text-[#394840] transition hover:text-[#10281E]'
            }
          >
            Online Booking
          </Link>
          <Link
            href="/dashboard"
            className={
              isOverlay
                ? 'text-[#F6F4EF]/85 transition hover:text-[#F6F4EF]'
                : 'text-[#394840] transition hover:text-[#10281E]'
            }
          >
            Provider Portal
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className={`text-sm font-medium transition ${
              isOverlay
                ? 'text-[#F6F4EF]/85 hover:text-[#F6F4EF]'
                : 'text-[#394840] hover:text-[#10281E]'
            }`}
          >
            Sign In
          </Link>
          <Link
            href="/book"
            className={
              isOverlay
                ? 'rounded-full bg-[#D4AF6A] px-4 py-2 text-sm font-semibold text-[#07140F] transition hover:bg-[#E9D3A3]'
                : 'rounded-full bg-[#10281E] px-4 py-2 text-sm font-semibold text-[#F6F4EF] transition hover:bg-[#193B2D]'
            }
          >
            Book Visit
          </Link>
        </div>
      </div>
    </header>
  );
}
