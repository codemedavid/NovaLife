import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSupabaseClient } from '@/lib/supabase/admin';

const bookingSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().optional().default(''),
  location: z.string().optional().default(''),
  appointmentType: z.enum(['telehealth_consult', 'home_nurse_injection', 'lab_baseline']),
  programId: z.string().optional(),
  dateLabel: z.string().min(1, 'Preferred date is required'),
  timeSlot: z.string().min(1, 'Preferred time slot is required'),
  goals: z.array(z.string()).optional().default([]),
  notes: z.string().optional().default(''),
});

const FALLBACK_AVAILABILITY = [
  { weekday: 1, dayName: 'Monday', timeSlots: ['09:00 AM', '10:30 AM', '01:00 PM', '03:00 PM', '04:30 PM'], active: true },
  { weekday: 2, dayName: 'Tuesday', timeSlots: ['09:00 AM', '10:30 AM', '01:00 PM', '03:00 PM', '04:30 PM'], active: true },
  { weekday: 3, dayName: 'Wednesday', timeSlots: ['09:00 AM', '10:30 AM', '01:00 PM', '03:00 PM', '04:30 PM'], active: true },
  { weekday: 4, dayName: 'Thursday', timeSlots: ['09:00 AM', '10:30 AM', '01:00 PM', '03:00 PM', '04:30 PM'], active: true },
  { weekday: 5, dayName: 'Friday', timeSlots: ['09:00 AM', '10:30 AM', '01:00 PM', '02:30 PM'], active: true },
  { weekday: 6, dayName: 'Saturday', timeSlots: ['10:00 AM', '11:30 AM', '01:00 PM'], active: true },
];

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export async function GET() {
  try {
    const supabase = getAdminSupabaseClient();
    const [availRes, programsRes] = await Promise.all([
      supabase.from('booking_availability').select('*').eq('active', true).order('weekday'),
      supabase
        .from('programs')
        .select('id, title, subtitle, category, duration_weeks, includes_nurse_support')
        .eq('status', 'published')
        .neq('kind', 'custom')
        .order('created_at', { ascending: false }),
    ]);

    const availability =
      !availRes.error && availRes.data && availRes.data.length > 0
        ? availRes.data.map((row: any) => ({
            weekday: row.weekday,
            dayName: WEEKDAYS[row.weekday] ?? String(row.weekday),
            timeSlots: row.time_slots ?? [],
            appointmentTypes: row.appointment_types ?? [],
            active: row.active,
            note: row.note ?? '',
          }))
        : FALLBACK_AVAILABILITY;

    return NextResponse.json({
      availability,
      programs: programsRes.data ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load booking options' },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = bookingSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid booking data' },
        { status: 400 },
      );
    }

    const input = parsed.data;
    const supabase = getAdminSupabaseClient();
    const normalizedEmail = input.email.trim().toLowerCase();
    const today = new Date().toISOString().slice(0, 10);

    // 1. Resolve or create client record
    const { data: existingClient } = await supabase
      .from('clients')
      .select('id, full_name, email')
      .ilike('email', normalizedEmail)
      .maybeSingle();

    let clientId = existingClient?.id;
    let clientName = existingClient?.full_name || input.fullName.trim();

    if (!clientId) {
      clientId = makeId('client');
      const { error: clientErr } = await supabase.from('clients').insert({
        id: clientId,
        full_name: input.fullName.trim(),
        email: normalizedEmail,
        phone: input.phone.trim(),
        location: input.location.trim() || 'Online / Concierge',
        occupation: 'Web Booking Member',
        status: 'pending_review',
        invite_code: 'WEB-BOOKING',
        primary_goals: input.goals.length > 0 ? input.goals : ['Longevity & Optimization'],
        schedule_style: 'Booked online via NovaLife Web',
        allergies: 'Pending clinical intake',
        current_medications: 'Pending clinical intake',
        prefer_home_nurse: input.appointmentType === 'home_nurse_injection',
        intake_notes: input.notes.trim(),
        intake_submitted_at: today,
        provider_note: 'Booked online via NovaLife Web — awaiting initial clinician consultation.',
        joined_at: today,
      });
      if (clientErr) throw clientErr;
    }

    // 2. Resolve optional program title
    let programTitle = '';
    if (input.programId) {
      const { data: prog } = await supabase
        .from('programs')
        .select('title')
        .eq('id', input.programId)
        .maybeSingle();
      programTitle = prog?.title ?? '';
    }

    const typeTitleMap = {
      telehealth_consult: 'Telehealth Longevity Consultation',
      home_nurse_injection: 'Concierge Home Nurse Visit',
      lab_baseline: 'Baseline Biomarker Lab Panel',
    };
    const apptTitle = programTitle
      ? `${typeTitleMap[input.appointmentType]} · ${programTitle}`
      : typeTitleMap[input.appointmentType];

    const appointmentId = makeId('appt');
    const locationOrLink =
      input.appointmentType === 'telehealth_consult'
        ? 'NovaLife Private Video Room'
        : input.location.trim() || 'Client Residence (TBD)';

    const { error: apptErr } = await supabase.from('appointments').insert({
      id: appointmentId,
      client_id: clientId,
      client_name: clientName,
      type: input.appointmentType,
      title: apptTitle,
      date_label: input.dateLabel.trim(),
      time_slot: input.timeSlot.trim(),
      location_or_link: locationOrLink,
      status: 'scheduled',
      notes: input.notes.trim() || 'Booked online via NovaLife Web.',
    });
    if (apptErr) throw apptErr;

    // 3. Ensure canonical provider chat thread exists and log booking request
    const threadId = `thread-provider-${clientId}`;
    const nowIso = new Date().toISOString();
    const msgBody = `Online booking confirmed: ${apptTitle} on ${input.dateLabel} at ${input.timeSlot}.${input.notes.trim() ? ` Notes: ${input.notes.trim()}` : ''}`;

    await supabase.from('message_threads').upsert(
      {
        id: threadId,
        thread_kind: 'provider',
        client_id: clientId,
        nurse_id: null,
        appointment_id: appointmentId,
        subject: `${clientName} · Care Concierge`,
        last_message_at: nowIso,
        last_message_preview: msgBody.slice(0, 140),
        last_sender_role: 'client',
      },
      { onConflict: 'id' },
    );

    await supabase.from('messages').insert({
      id: makeId('msg'),
      thread_id: threadId,
      sender_role: 'client',
      sender_id: clientId,
      sender_name: clientName,
      body: msgBody,
      appointment_id: appointmentId,
      client_message_id: makeId('cmsg'),
      created_at: nowIso,
    });

    return NextResponse.json({
      ok: true,
      booking: {
        appointmentId,
        clientId,
        clientName,
        title: apptTitle,
        dateLabel: input.dateLabel,
        timeSlot: input.timeSlot,
        locationOrLink,
      },
    });
  } catch (err) {
    console.error('[api/booking] POST error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to complete booking' },
      { status: 500 },
    );
  }
}
