import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSupabaseClient } from '@/lib/supabase/admin';

const submitQualifySchema = z.object({
  token: z.string().min(3),
  fullName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional().default(''),
  location: z.string().optional().default(''),
  primaryGoals: z.array(z.string()).default([]),
  allergies: z.string().optional().default('None reported'),
  currentMedications: z.string().optional().default('None reported'),
  preferHomeNurse: z.boolean().optional().default(true),
  notes: z.string().optional().default(''),
  answers: z.record(z.unknown()).optional().default({}),
});

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export async function GET(req: Request) {
  try {
    const token = new URL(req.url).searchParams.get('token')?.trim();
    if (!token) {
      return NextResponse.json({ error: 'Missing invite token' }, { status: 400 });
    }

    const supabase = getAdminSupabaseClient();
    const { data: invite, error: invErr } = await supabase
      .from('qualification_invites')
      .select('*')
      .eq('token', token)
      .maybeSingle();

    if (invErr) throw invErr;
    if (!invite) {
      return NextResponse.json({ error: 'Qualification invite not found or expired' }, { status: 404 });
    }

    if (invite.status === 'sent') {
      await supabase
        .from('qualification_invites')
        .update({ status: 'opened' })
        .eq('id', invite.id);
    }

    const [flowRes, programRes] = await Promise.all([
      supabase.from('qualification_flows').select('*').eq('id', invite.flow_id).maybeSingle(),
      invite.program_id
        ? supabase.from('programs').select('id, title, subtitle, duration_weeks').eq('id', invite.program_id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    return NextResponse.json({
      invite: {
        id: invite.id,
        token: invite.token,
        recipientName: invite.recipient_name,
        recipientEmail: invite.recipient_email,
        recipientPhone: invite.recipient_phone,
        personalNote: invite.personal_note,
        status: invite.status === 'sent' ? 'opened' : invite.status,
      },
      flow: flowRes.data
        ? {
            id: flowRes.data.id,
            title: flowRes.data.title,
            subtitle: flowRes.data.subtitle,
            description: flowRes.data.description,
            steps: flowRes.data.steps ?? [],
          }
        : null,
      program: programRes.data ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load qualification invite' },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = submitQualifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid qualification submission' },
        { status: 400 },
      );
    }

    const input = parsed.data;
    const supabase = getAdminSupabaseClient();
    const today = new Date().toISOString().slice(0, 10);
    const nowIso = new Date().toISOString();

    const { data: invite, error: invErr } = await supabase
      .from('qualification_invites')
      .select('*')
      .eq('token', input.token)
      .maybeSingle();

    if (invErr) throw invErr;
    if (!invite) {
      return NextResponse.json({ error: 'Invite token not found' }, { status: 404 });
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    let clientId = invite.client_id as string | null;

    if (!clientId) {
      const { data: byEmail } = await supabase
        .from('clients')
        .select('id')
        .ilike('email', normalizedEmail)
        .maybeSingle();
      clientId = byEmail?.id ?? null;
    }

    if (clientId) {
      const { error: updErr } = await supabase
        .from('clients')
        .update({
          full_name: input.fullName.trim(),
          phone: input.phone.trim(),
          location: input.location.trim(),
          primary_goals: input.primaryGoals,
          allergies: input.allergies.trim() || 'None reported',
          current_medications: input.currentMedications.trim() || 'None reported',
          prefer_home_nurse: input.preferHomeNurse,
          intake_notes: input.notes.trim(),
          intake_payload: {
            flowId: invite.flow_id,
            inviteToken: invite.token,
            answers: input.answers,
            submittedVia: 'web',
            submittedAt: nowIso,
          },
          intake_submitted_at: today,
          status: 'pending_review',
        })
        .eq('id', clientId);
      if (updErr) throw updErr;
    } else {
      clientId = makeId('client');
      const { error: insErr } = await supabase.from('clients').insert({
        id: clientId,
        full_name: input.fullName.trim(),
        email: normalizedEmail,
        phone: input.phone.trim(),
        location: input.location.trim() || 'Online',
        occupation: 'Prospective Member',
        status: 'pending_review',
        invite_code: invite.token,
        primary_goals:
          input.primaryGoals.length > 0 ? input.primaryGoals : ['Longevity & Optimization'],
        schedule_style: 'Completed web qualification',
        allergies: input.allergies.trim() || 'None reported',
        current_medications: input.currentMedications.trim() || 'None reported',
        prefer_home_nurse: input.preferHomeNurse,
        intake_notes: input.notes.trim(),
        intake_payload: {
          flowId: invite.flow_id,
          inviteToken: invite.token,
          answers: input.answers,
          submittedVia: 'web',
          submittedAt: nowIso,
        },
        intake_submitted_at: today,
        provider_note: `Qualification completed online (invite ${invite.token}) — awaiting Sir Larry review.`,
        joined_at: today,
      });
      if (insErr) throw insErr;
    }

    await supabase
      .from('qualification_invites')
      .update({
        status: 'completed',
        client_id: clientId,
        completed_at: nowIso,
      })
      .eq('id', invite.id);

    // Notify provider thread
    const threadId = `thread-provider-${clientId}`;
    const bodyText = `Completed clinical qualification intake online (code ${invite.token}). Goals: ${input.primaryGoals.join(', ') || 'General Longevity'}. Ready for clinician review.`;

    await supabase.from('message_threads').upsert(
      {
        id: threadId,
        thread_kind: 'provider',
        client_id: clientId,
        nurse_id: null,
        subject: `${input.fullName.trim()} · Care Concierge`,
        last_message_at: nowIso,
        last_message_preview: bodyText.slice(0, 140),
        last_sender_role: 'client',
      },
      { onConflict: 'id' },
    );

    await supabase.from('messages').insert({
      id: makeId('msg'),
      thread_id: threadId,
      sender_role: 'client',
      sender_id: clientId,
      sender_name: input.fullName.trim(),
      body: bodyText,
      client_message_id: makeId('cmsg'),
      created_at: nowIso,
    });

    return NextResponse.json({
      ok: true,
      clientId,
      token: invite.token,
    });
  } catch (err) {
    console.error('[api/qualify] POST error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to submit qualification' },
      { status: 500 },
    );
  }
}
