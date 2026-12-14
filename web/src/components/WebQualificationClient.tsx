'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';

interface WebQualificationClientProps {
  token: string;
}

const GOALS = [
  'Executive Energy & Focus',
  'Deep Sleep & Recovery',
  'Joint & Tissue Repair',
  'Metabolic Reset',
  'Travel Resilience',
  'Longevity & Anti-Aging',
];

export function WebQualificationClient({ token }: WebQualificationClientProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inviteData, setInviteData] = useState<{
    invite: {
      recipientName: string | null;
      recipientEmail: string | null;
      recipientPhone: string | null;
      personalNote: string | null;
      status: string;
    };
    flow: { title: string; subtitle: string; description: string } | null;
    program: { id: string; title: string; duration_weeks: number } | null;
  } | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [primaryGoals, setPrimaryGoals] = useState<string[]>(['Executive Energy & Focus']);
  const [allergies, setAllergies] = useState('');
  const [currentMedications, setCurrentMedications] = useState('');
  const [preferHomeNurse, setPreferHomeNurse] = useState(true);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch(`/api/qualify?token=${encodeURIComponent(token)}`);
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || 'Invite link not found');
          setLoading(false);
          return;
        }
        setInviteData(data);
        setFullName(data.invite.recipientName || '');
        setEmail(data.invite.recipientEmail || '');
        setPhone(data.invite.recipientPhone || '');
        if (data.invite.status === 'completed') {
          setSubmitted(true);
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load invite');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/qualify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          fullName,
          email,
          phone,
          location,
          primaryGoals,
          allergies,
          currentMedications,
          preferHomeNurse,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to submit qualification');
        setSubmitting(false);
        return;
      }
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission error');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-[#E6E2D8] bg-white p-8 text-sm text-[#59665F]">
        Loading your private qualification intake…
      </div>
    );
  }

  if (error && !inviteData) {
    return (
      <div className="rounded-xl border border-[#A82630]/25 bg-[#FBEFEF] p-8 text-sm text-[#A82630]">
        <p className="font-semibold">Qualification Invite Unavailable</p>
        <p className="mt-1">{error}</p>
        <Link href="/book" className="mt-4 inline-block font-semibold text-[#10281E] underline">
          Book a consultation instead
        </Link>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="rounded-xl border border-[#E6E2D8] bg-white p-10">
        <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#F2F8F4] text-[#24825A]">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-[#24825A]">
          Intake Received
        </p>
        <h2 className="mt-2 font-serif text-3xl text-[#10281E]">
          Your qualification is with Sir Larry, NP.
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#59665F]">
          Your clinical assessment has been recorded under invite code <span className="font-mono font-semibold text-[#10281E]">{token}</span>. We will follow up shortly in NovaLife to finalize your protocol.
        </p>
        <Link
          href="/book"
          className="mt-8 inline-block rounded-full bg-[#10281E] px-6 py-3 text-sm font-semibold text-[#F6F4EF]"
        >
          Schedule Your Kickoff Call
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 rounded-xl border border-[#E6E2D8] bg-white p-8">
      <div className="border-b border-[#E6E2D8] pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#24825A]">
          Invite Code · {token}
        </p>
        <h2 className="mt-1 font-serif text-2xl text-[#10281E]">
          {inviteData?.flow?.title || 'NovaLife Clinical Qualification'}
        </h2>
        {inviteData?.program && (
          <p className="mt-1 text-sm text-[#394840]">
            Program: <span className="font-semibold">{inviteData.program.title}</span> ({inviteData.program.duration_weeks} weeks)
          </p>
        )}
        {inviteData?.invite.personalNote && (
          <p className="mt-3 rounded-lg bg-[#F6F4EF] px-4 py-3 text-sm italic text-[#394840]">
            &ldquo;{inviteData.invite.personalNote}&rdquo;
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-[#394840]">Full Name *</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#E6E2D8] px-3.5 py-2.5 text-sm outline-none focus:border-[#10281E]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#394840]">Email *</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#E6E2D8] px-3.5 py-2.5 text-sm outline-none focus:border-[#10281E]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#394840]">Phone</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#E6E2D8] px-3.5 py-2.5 text-sm outline-none focus:border-[#10281E]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#394840]">City / Location</label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#E6E2D8] px-3.5 py-2.5 text-sm outline-none focus:border-[#10281E]"
          />
        </div>
      </div>

      <div>
        <p className="text-xs font-medium text-[#394840]">Health & Longevity Goals</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {GOALS.map((goal) => {
            const active = primaryGoals.includes(goal);
            return (
              <button
                key={goal}
                type="button"
                onClick={() =>
                  setPrimaryGoals((prev) =>
                    prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal],
                  )
                }
                className={`rounded-full border px-3 py-1.5 text-xs transition ${
                  active
                    ? 'border-[#10281E] bg-[#10281E] text-[#F6F4EF]'
                    : 'border-[#E6E2D8] bg-[#F6F4EF] text-[#394840]'
                }`}
              >
                {goal}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-[#394840]">Known Allergies</label>
          <input
            type="text"
            value={allergies}
            onChange={(e) => setAllergies(e.target.value)}
            placeholder="None reported"
            className="mt-1.5 w-full rounded-lg border border-[#E6E2D8] px-3.5 py-2.5 text-sm outline-none focus:border-[#10281E]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#394840]">Current Medications / Peptides</label>
          <input
            type="text"
            value={currentMedications}
            onChange={(e) => setCurrentMedications(e.target.value)}
            placeholder="None reported"
            className="mt-1.5 w-full rounded-lg border border-[#E6E2D8] px-3.5 py-2.5 text-sm outline-none focus:border-[#10281E]"
          />
        </div>
      </div>

      <label className="flex items-center gap-3 text-sm text-[#394840]">
        <input
          type="checkbox"
          checked={preferHomeNurse}
          onChange={(e) => setPreferHomeNurse(e.target.checked)}
          className="h-4 w-4 accent-[#10281E]"
        />
        I would like concierge home nurse support for initial peptide administration
      </label>

      <div>
        <label className="block text-xs font-medium text-[#394840]">Additional Clinical Notes</label>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="mt-1.5 w-full rounded-lg border border-[#E6E2D8] px-3.5 py-2.5 text-sm outline-none focus:border-[#10281E]"
        />
      </div>

      {error && (
        <div className="rounded-lg border border-[#A82630]/25 bg-[#FBEFEF] px-4 py-3 text-sm text-[#A82630]">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-full bg-[#10281E] px-6 py-3.5 text-sm font-semibold text-[#F6F4EF] transition hover:bg-[#193B2D] disabled:opacity-60"
      >
        {submitting ? 'Submitting Intake…' : 'Submit Clinical Qualification'}
      </button>
    </form>
  );
}
