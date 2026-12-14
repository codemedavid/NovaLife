'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, CheckCircle2, Clock, Home, Stethoscope, TestTube2 } from 'lucide-react';

interface AvailabilitySlot {
  weekday: number;
  dayName: string;
  timeSlots: string[];
  active: boolean;
}

interface ProgramOption {
  id: string;
  title: string;
  category: string;
  duration_weeks: number;
}

interface BookingWizardProps {
  initialProgramId?: string;
}

const GOAL_OPTIONS = [
  'Executive Energy & Focus',
  'Deep Sleep & Recovery',
  'Joint & Tissue Repair',
  'Metabolic Reset',
  'Travel Resilience',
  'Longevity & Anti-Aging',
];

const SERVICE_OPTIONS = [
  {
    id: 'telehealth_consult' as const,
    title: 'Telehealth Consultation',
    duration: '30 min · Private Video',
    description: '1-on-1 longevity & peptide protocol planning with Sir Larry, NP.',
    icon: Stethoscope,
  },
  {
    id: 'home_nurse_injection' as const,
    title: 'Concierge Home Nurse Visit',
    duration: '45 min · In-Home',
    description: 'Registered nurse visit for peptide administration or kickoff coaching.',
    icon: Home,
  },
  {
    id: 'lab_baseline' as const,
    title: 'Baseline Biomarker Lab Panel',
    duration: '20 min · Phlebotomy',
    description: 'Comprehensive hormone, metabolic, and cellular longevity markers.',
    icon: TestTube2,
  },
];

function buildUpcomingDates(availability: AvailabilitySlot[]) {
  const activeMap = new Map(availability.map((a) => [a.weekday, a]));
  const dates: Array<{ label: string; weekday: number; timeSlots: string[] }> = [];
  const cursor = new Date();
  cursor.setDate(cursor.getDate() + 1);

  for (let i = 0; i < 14 && dates.length < 7; i++) {
    const weekday = cursor.getDay();
    const slot = activeMap.get(weekday);
    if (slot && slot.active && slot.timeSlots.length > 0) {
      const label = cursor.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
      dates.push({ label, weekday, timeSlots: slot.timeSlots });
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

export function BookingWizard({ initialProgramId }: BookingWizardProps) {
  const [availability, setAvailability] = useState<AvailabilitySlot[]>([]);
  const [programs, setPrograms] = useState<ProgramOption[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  const [appointmentType, setAppointmentType] = useState<
    'telehealth_consult' | 'home_nurse_injection' | 'lab_baseline'
  >('telehealth_consult');
  const [programId, setProgramId] = useState(initialProgramId ?? '');
  const [dateLabel, setDateLabel] = useState('');
  const [timeSlot, setTimeSlot] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [goals, setGoals] = useState<string[]>(['Executive Energy & Focus']);
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    appointmentId: string;
    title: string;
    dateLabel: string;
    timeSlot: string;
    locationOrLink: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch('/api/booking');
        const data = await res.json();
        if (!active) return;
        const avail: AvailabilitySlot[] = data.availability ?? [];
        setAvailability(avail);
        setPrograms(data.programs ?? []);
        const upcoming = buildUpcomingDates(avail);
        if (upcoming[0]) {
          setDateLabel(upcoming[0].label);
          setTimeSlot(upcoming[0].timeSlots[0] ?? '');
        }
      } catch {
        // Handled with graceful fallback
      } finally {
        if (active) setLoadingOptions(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const upcomingDates = useMemo(() => buildUpcomingDates(availability), [availability]);
  const activeTimeSlots = useMemo(
    () => upcomingDates.find((d) => d.label === dateLabel)?.timeSlots ?? ['09:00 AM', '11:00 AM', '02:00 PM'],
    [upcomingDates, dateLabel],
  );

  function toggleGoal(goal: string) {
    setGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          location,
          appointmentType,
          programId: programId || undefined,
          dateLabel: dateLabel || 'Upcoming Consult',
          timeSlot: timeSlot || '10:00 AM',
          goals,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not confirm booking');
        setSubmitting(false);
        return;
      }
      setConfirmed(data.booking);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking submission failed');
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmed) {
    return (
      <div className="rounded-xl border border-[#E6E2D8] bg-white p-10">
        <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#F2F8F4] text-[#24825A]">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-[#24825A]">
          Appointment Confirmed
        </p>
        <h2 className="mt-2 font-serif text-3xl text-[#10281E]">{confirmed.title}</h2>
        <p className="mt-2 text-sm text-[#59665F]">
          Your booking has synced directly with Sir Larry, NP and the NovaLife care team.
        </p>

        <dl className="mt-8 grid gap-4 border-y border-[#E6E2D8] py-6 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase tracking-wider text-[#59665F]">Date & Time</dt>
            <dd className="mt-1 font-semibold text-[#10281E]">
              {confirmed.dateLabel} · {confirmed.timeSlot}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-[#59665F]">Location / Link</dt>
            <dd className="mt-1 font-semibold text-[#10281E]">{confirmed.locationOrLink}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-[#59665F]">Reference</dt>
            <dd className="mt-1 font-mono text-xs text-[#394840]">{confirmed.appointmentId}</dd>
          </div>
        </dl>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link
            href="/programs"
            className="rounded-full bg-[#10281E] px-6 py-3 text-sm font-semibold text-[#F6F4EF] transition hover:bg-[#193B2D]"
          >
            Explore Programs
          </Link>
          <button
            type="button"
            onClick={() => setConfirmed(null)}
            className="text-sm font-medium text-[#394840] underline underline-offset-4 hover:text-[#10281E]"
          >
            Book another visit
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8 rounded-xl border border-[#E6E2D8] bg-white p-8">
      {/* Step 1: Service Type */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#59665F]">
          1. Select Visit Type
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {SERVICE_OPTIONS.map((svc) => {
            const Icon = svc.icon;
            const selected = appointmentType === svc.id;
            return (
              <button
                key={svc.id}
                type="button"
                onClick={() => setAppointmentType(svc.id)}
                className={`rounded-lg border p-4 text-left transition ${
                  selected
                    ? 'border-[#10281E] bg-[#F2F8F4]'
                    : 'border-[#E6E2D8] bg-white hover:border-[#10281E]/40'
                }`}
              >
                <Icon className={`h-4 w-4 ${selected ? 'text-[#10281E]' : 'text-[#59665F]'}`} />
                <p className="mt-3 text-sm font-semibold text-[#10281E]">{svc.title}</p>
                <p className="mt-0.5 text-xs text-[#24825A]">{svc.duration}</p>
                <p className="mt-2 text-xs leading-relaxed text-[#59665F]">{svc.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional Program */}
      {programs.length > 0 && (
        <div>
          <label
            htmlFor="program"
            className="block text-xs font-semibold uppercase tracking-wider text-[#59665F]"
          >
            Program of Interest (Optional)
          </label>
          <select
            id="program"
            value={programId}
            onChange={(e) => setProgramId(e.target.value)}
            className="mt-2 w-full rounded-lg border border-[#E6E2D8] bg-white px-4 py-3 text-sm text-[#0F1A14] outline-none focus:border-[#10281E]"
          >
            <option value="">General Longevity Consultation</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.duration_weeks} weeks)
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Step 2: Date & Time */}
      <div className="border-t border-[#E6E2D8] pt-6">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#59665F]">
          <Calendar className="h-3.5 w-3.5" />
          2. Choose Date & Time
        </p>

        {loadingOptions ? (
          <p className="mt-3 text-sm text-[#59665F]">Loading clinic availability…</p>
        ) : (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              {upcomingDates.map((d) => {
                const selected = dateLabel === d.label;
                return (
                  <button
                    key={d.label}
                    type="button"
                    onClick={() => {
                      setDateLabel(d.label);
                      setTimeSlot(d.timeSlots[0] ?? '');
                    }}
                    className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
                      selected
                        ? 'border-[#10281E] bg-[#10281E] text-[#F6F4EF]'
                        : 'border-[#E6E2D8] bg-[#F6F4EF] text-[#394840] hover:border-[#10281E]/50'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Clock className="mr-1 h-3.5 w-3.5 text-[#59665F]" />
              {activeTimeSlots.map((slot) => {
                const selected = timeSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTimeSlot(slot)}
                    className={`rounded-md border px-3.5 py-1.5 text-xs font-medium transition ${
                      selected
                        ? 'border-[#24825A] bg-[#F2F8F4] text-[#10281E]'
                        : 'border-[#E6E2D8] bg-white text-[#394840] hover:border-[#10281E]/40'
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Step 3: Contact & Goals */}
      <div className="border-t border-[#E6E2D8] pt-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#59665F]">
          3. Your Details
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#394840]">Full Name *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Elena Rostova"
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
              placeholder="elena@example.com"
              className="mt-1.5 w-full rounded-lg border border-[#E6E2D8] px-3.5 py-2.5 text-sm outline-none focus:border-[#10281E]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#394840]">Phone</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(310) 555-0192"
              className="mt-1.5 w-full rounded-lg border border-[#E6E2D8] px-3.5 py-2.5 text-sm outline-none focus:border-[#10281E]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#394840]">
              {appointmentType === 'home_nurse_injection' ? 'Home Visit Address / City' : 'City / Timezone'}
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Beverly Hills, CA"
              className="mt-1.5 w-full rounded-lg border border-[#E6E2D8] px-3.5 py-2.5 text-sm outline-none focus:border-[#10281E]"
            />
          </div>
        </div>

        <div className="mt-5">
          <p className="text-xs font-medium text-[#394840]">Primary Focus Areas</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {GOAL_OPTIONS.map((goal) => {
              const active = goals.includes(goal);
              return (
                <button
                  key={goal}
                  type="button"
                  onClick={() => toggleGoal(goal)}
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

        <div className="mt-5">
          <label className="block text-xs font-medium text-[#394840]">
            Clinical Notes or Questions (Optional)
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Share any goals, upcoming travel, or questions for Sir Larry, NP…"
            className="mt-1.5 w-full rounded-lg border border-[#E6E2D8] px-3.5 py-2.5 text-sm outline-none focus:border-[#10281E]"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[#A82630]/25 bg-[#FBEFEF] px-4 py-3 text-sm text-[#A82630]">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-full bg-[#10281E] px-6 py-4 text-sm font-semibold text-[#F6F4EF] transition hover:bg-[#193B2D] disabled:opacity-60"
      >
        {submitting ? 'Confirming Appointment…' : 'Confirm Online Booking'}
      </button>
    </form>
  );
}
