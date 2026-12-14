import type { SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_PROVIDER_ACTOR, type McpActor } from './rbac.js';

export const PROVIDER_SENDER_ID = 'sir-larry';
export const PROVIDER_SENDER_NAME = 'Sir Larry, NP';

export type ProgramKind = 'basic_template' | 'open_lifestyle' | 'custom';
export type AdministrationRoute = 'SubQ Injection' | 'IM Injection' | 'Oral / Sublingual';
export type AppointmentType = 'home_nurse_injection' | 'telehealth_consult' | 'lab_baseline';
export type AppointmentStatus = 'scheduled' | 'en_route' | 'completed' | 'cancelled';
export type QualificationStatus = 'pending_review' | 'approved_onboarding' | 'active';
export type ProgramBlockType =
  | 'medication_protocol'
  | 'peptide_intro'
  | 'video_briefing'
  | 'resource_guide'
  | 'meal_prep_nutrition'
  | 'daily_lifestyle_task'
  | 'structured_checkin_log'
  | 'nurse_or_lab_milestone';
export type ProgramPillar = 'clinical' | 'nutrition' | 'lifestyle' | 'education' | 'telemetry';
export type TimeWindow = 'morning_fasted' | 'midday' | 'afternoon' | 'evening' | 'anytime';
export type RecurrenceKind =
  | 'once_on_day'
  | 'daily'
  | 'weekly_days'
  | 'cycle_on_off'
  | 'phase_always';

export interface NovaLifeServiceOptions {
  actor?: McpActor;
  siteUrl?: string;
}

export interface PeptideBlueprintInput {
  name: string;
  category?: string;
  dosage: string;
  frequency?: string;
  timing?: string;
  route?: AdministrationRoute;
  administeredBy?: 'self' | 'nurse';
  instructions?: string;
}

export interface ProductInput {
  name: string;
  category: 'Peptide' | 'Supplement' | 'Lab Panel' | 'Concierge Kit';
  cadence: string;
}

export interface CustomBlockInput {
  blockType: ProgramBlockType;
  title: string;
  subtitle?: string;
  pillar?: ProgramPillar;
  timeWindow?: TimeWindow;
  recurrence?: RecurrenceKind;
  startDay?: number;
  endDay?: number;
  weekdays?: number[];
  isRequired?: boolean;
  payload?: Record<string, unknown>;
}

export interface CreateProgramInput {
  title: string;
  subtitle?: string;
  kind?: ProgramKind;
  category?: string;
  targetAudience?: string;
  durationWeeks?: number;
  summary: string;
  highlights?: string[];
  includesNurseSupport?: boolean;
  requiresQualification?: boolean;
  qualificationFlowId?: string;
  peptides?: PeptideBlueprintInput[];
  products?: ProductInput[];
  blocks?: CustomBlockInput[];
  assignToClient?: string;
  welcomeMessage?: string;
}

export interface AddProgramBlockInput {
  program: string;
  block: CustomBlockInput;
  phaseIndex?: number;
}

export interface AssignProgramInput {
  client: string;
  program: string;
  clinicianNotes?: string;
  startDate?: string;
  notifyClient?: boolean;
  messageBody?: string;
}

export interface ScheduleAppointmentInput {
  client: string;
  type: AppointmentType;
  title: string;
  dateLabel: string;
  timeSlot: string;
  locationOrLink?: string;
  nurse?: string;
  peptideName?: string;
  dosage?: string;
  notes?: string;
  notifyClient?: boolean;
}

export interface UpdateAppointmentInput {
  appointmentId: string;
  status?: AppointmentStatus;
  dateLabel?: string;
  timeSlot?: string;
  locationOrLink?: string;
  nurse?: string;
  notes?: string;
  clinicalVisitNote?: string;
}

export interface SendMessageInput {
  client?: string;
  threadId?: string;
  body: string;
  appointmentId?: string;
  subject?: string;
}

export interface SendQualificationInviteInput {
  recipientName: string;
  recipientEmail?: string;
  recipientPhone?: string;
  flowId?: string;
  program?: string;
  client?: string;
  personalNote?: string;
  notifyClient?: boolean;
}

export interface BookingAvailabilitySlotInput {
  weekday: number;
  timeSlots: string[];
  active?: boolean;
  appointmentTypes?: AppointmentType[];
  note?: string;
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function makeToken(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'NVL-';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function toISODate(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function normalizeConflictKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function normalizeSiteUrl(url?: string): string {
  if (!url?.trim()) return 'http://localhost:3000';
  return url.trim().replace(/\/+$/, '');
}

function defaultPillarForBlockType(blockType: ProgramBlockType): ProgramPillar {
  switch (blockType) {
    case 'medication_protocol':
    case 'nurse_or_lab_milestone':
      return 'clinical';
    case 'meal_prep_nutrition':
      return 'nutrition';
    case 'daily_lifestyle_task':
      return 'lifestyle';
    case 'structured_checkin_log':
      return 'telemetry';
    case 'peptide_intro':
    case 'video_briefing':
    case 'resource_guide':
    default:
      return 'education';
  }
}

function defaultAuthorityForBlockType(
  blockType: ProgramBlockType,
): 'clinician_locked' | 'client_flexible' {
  if (blockType === 'meal_prep_nutrition' || blockType === 'daily_lifestyle_task') {
    return 'client_flexible';
  }
  return 'clinician_locked';
}

function buildDefaultPayload(block: CustomBlockInput): Record<string, unknown> {
  if (block.payload && Object.keys(block.payload).length > 0) {
    return block.payload;
  }
  switch (block.blockType) {
    case 'medication_protocol':
      return {
        compoundName: block.title,
        conflictKey: normalizeConflictKey(block.title),
        category: 'Peptide Protocol',
        dosage: 'As prescribed',
        route: 'SubQ Injection',
        administeredBy: 'self',
        instructions: block.subtitle || 'Follow clinician administration instructions.',
      };
    case 'peptide_intro':
      return {
        compoundName: block.title,
        conflictKey: normalizeConflictKey(block.title),
        category: 'Peptide Education',
        stageLabel: 'Phase 1',
        whyNow: block.subtitle || 'Core compound introduction.',
        benefits: ['Targeted cellular support', 'Clinician-guided titration'],
        dosageOverview: 'Per protocol',
        route: 'SubQ Injection',
        administeredBy: 'self',
        safetyNote: 'Consult your NovaLife clinician if you notice any injection site irritation.',
        activationMode: 'self_unlock',
      };
    case 'video_briefing':
      return {
        videoUrl: '',
        durationSec: 180,
        speaker: PROVIDER_SENDER_NAME,
        contextLabel: 'Clinical Briefing',
        keyTakeaways: [block.subtitle || 'Key protocol overview'],
        transcriptSummary: block.subtitle || block.title,
      };
    case 'resource_guide':
      return {
        format: 'playbook',
        readTimeMin: 4,
        sections: [
          {
            heading: block.title,
            bullets: [block.subtitle || 'Follow step-by-step clinic instructions.'],
          },
        ],
      };
    case 'meal_prep_nutrition':
      return {
        mode: 'daily_meal',
        mealSlot: 'lunch',
        targetMacros: { proteinG: 40, carbsG: 35, fatsG: 15, calories: 450 },
        prepSummary: block.subtitle || 'High-protein, whole-food longevity meal.',
        prepSteps: ['Prioritize lean protein', 'Pair with fiber-rich vegetables'],
        travelSwap: 'Grilled salmon or chicken with greens and olive oil.',
        logOptions: ['Followed plan', 'Travel swap', 'Modified'],
      };
    case 'daily_lifestyle_task':
      return {
        habitCategory: 'circadian',
        durationMin: 15,
        cue: block.subtitle || 'Anchor to your morning or evening routine.',
        whyItMatters: 'Supports metabolic, circadian, and recovery optimization.',
      };
    case 'structured_checkin_log':
      return {
        prompt: block.subtitle || 'Log your daily energy, sleep, and recovery.',
        metrics: [
          { key: 'energy', label: 'Energy', kind: 'scale_1_5', alertBelow: 2 },
          { key: 'sleep', label: 'Sleep Quality', kind: 'scale_1_5', alertBelow: 2 },
        ],
        symptomTags: ['None', 'Mild fatigue', 'Headache', 'Injection site redness'],
        allowNote: true,
      };
    case 'nurse_or_lab_milestone':
      return {
        milestoneType: 'home_nurse_visit',
        recommendedAction: block.subtitle || 'Schedule with your NovaLife care team.',
        prepInstructions: 'Hydrate well prior to visit.',
      };
  }
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export class NovaLifeService {
  readonly actor: McpActor;
  readonly siteUrl: string;

  constructor(
    private readonly supabase: SupabaseClient,
    options?: NovaLifeServiceOptions,
  ) {
    this.actor = options?.actor ?? DEFAULT_PROVIDER_ACTOR;
    this.siteUrl = normalizeSiteUrl(options?.siteUrl);
  }

  private get providerSenderId(): string {
    return PROVIDER_SENDER_ID;
  }

  private get providerSenderName(): string {
    return this.actor.fullName?.trim() || PROVIDER_SENDER_NAME;
  }

  // ---------------------------------------------------------------------------
  // Audit Logging
  // ---------------------------------------------------------------------------

  async recordAuditLog(params: {
    toolName: string;
    status: 'ok' | 'error';
    argumentsSummary?: Record<string, unknown>;
    errorMessage?: string;
    transport?: string;
  }): Promise<void> {
    try {
      await this.supabase.from('mcp_audit_logs').insert({
        actor_user_id: this.actor.userId,
        actor_email: this.actor.email,
        actor_role: this.actor.role,
        tool_name: params.toolName,
        status: params.status,
        arguments_summary: params.argumentsSummary ?? {},
        error_message: params.errorMessage ?? null,
        transport: params.transport ?? 'mcp',
      });
    } catch {
      // Never block tool execution if audit table hasn't been migrated yet.
    }
  }

  // ---------------------------------------------------------------------------
  // Entity resolvers
  // ---------------------------------------------------------------------------

  async resolveClient(identifier: string): Promise<Record<string, any>> {
    const query = identifier.trim();
    if (!query) throw new Error('Client ID or name is required.');

    const { data: exact, error: exactErr } = await this.supabase
      .from('clients')
      .select('*')
      .eq('id', query)
      .maybeSingle();
    if (exactErr) throw exactErr;
    if (exact) return exact;

    const { data: matches, error: searchErr } = await this.supabase
      .from('clients')
      .select('*')
      .or(`full_name.ilike.%${query}%,email.ilike.%${query}%`);
    if (searchErr) throw searchErr;

    if (!matches || matches.length === 0) {
      throw new Error(`No client found matching "${identifier}".`);
    }
    if (matches.length > 1) {
      const names = matches.map((c: any) => `${c.full_name} (${c.id})`).join(', ');
      throw new Error(
        `Multiple clients match "${identifier}": ${names}. Please specify the exact client ID or full name.`,
      );
    }
    return matches[0];
  }

  async resolveProgram(identifier: string): Promise<Record<string, any>> {
    const query = identifier.trim();
    if (!query) throw new Error('Program ID or title is required.');

    const { data: exact, error: exactErr } = await this.supabase
      .from('programs')
      .select('*')
      .eq('id', query)
      .maybeSingle();
    if (exactErr) throw exactErr;
    if (exact) return exact;

    const { data: matches, error: searchErr } = await this.supabase
      .from('programs')
      .select('*')
      .ilike('title', `%${query}%`);
    if (searchErr) throw searchErr;

    if (!matches || matches.length === 0) {
      throw new Error(`No program found matching "${identifier}".`);
    }
    if (matches.length > 1) {
      const titles = matches.map((p: any) => `${p.title} (${p.id})`).join(', ');
      throw new Error(
        `Multiple programs match "${identifier}": ${titles}. Please specify the exact program ID or title.`,
      );
    }
    return matches[0];
  }

  async resolveNurse(identifier: string): Promise<Record<string, any>> {
    const query = identifier.trim();
    if (!query) throw new Error('Nurse ID or name is required.');

    const { data: exact, error: exactErr } = await this.supabase
      .from('nurses')
      .select('*')
      .eq('id', query)
      .maybeSingle();
    if (exactErr) throw exactErr;
    if (exact) return exact;

    const { data: matches, error: searchErr } = await this.supabase
      .from('nurses')
      .select('*')
      .ilike('full_name', `%${query}%`);
    if (searchErr) throw searchErr;

    if (!matches || matches.length === 0) {
      throw new Error(`No nurse found matching "${identifier}".`);
    }
    if (matches.length > 1) {
      const names = matches.map((n: any) => `${n.full_name} (${n.id})`).join(', ');
      throw new Error(`Multiple nurses match "${identifier}": ${names}. Please specify the exact nurse ID.`);
    }
    return matches[0];
  }

  // ---------------------------------------------------------------------------
  // 1. Clinic Briefing
  // ---------------------------------------------------------------------------

  async getClinicBriefing() {
    const [
      clientsRes,
      appointmentsRes,
      threadsRes,
      messagesRes,
      readStatesRes,
      peptidesRes,
      logsRes,
      stepsRes,
      invitesRes,
      programsRes,
    ] = await Promise.all([
      this.supabase.from('clients').select('*').order('joined_at', { ascending: false }),
      this.supabase.from('appointments').select('*').order('created_at', { ascending: false }),
      this.supabase
        .from('message_threads')
        .select('*')
        .order('last_message_at', { ascending: false, nullsFirst: false }),
      this.supabase.from('messages').select('*').order('created_at', { ascending: false }).limit(200),
      this.supabase
        .from('thread_read_states')
        .select('*')
        .eq('reader_role', 'provider')
        .eq('reader_id', this.providerSenderId),
      this.supabase.from('client_peptides').select('*').eq('status', 'active'),
      this.supabase.from('client_program_logs').select('*').order('logged_at', { ascending: false }).limit(50),
      this.supabase.from('client_onboarding_steps').select('*'),
      this.supabase.from('qualification_invites').select('*').order('created_at', { ascending: false }).limit(20),
      this.supabase.from('programs').select('id, title, status, kind'),
    ]);

    const clients = clientsRes.data ?? [];
    const appointments = appointmentsRes.data ?? [];
    const threads = threadsRes.data ?? [];
    const messages = messagesRes.data ?? [];
    const readStates = readStatesRes.data ?? [];
    const peptides = peptidesRes.data ?? [];
    const logs = logsRes.data ?? [];
    const steps = stepsRes.data ?? [];
    const invites = invitesRes.data ?? [];
    const programs = programsRes.data ?? [];

    const clientMap = new Map<string, any>(clients.map((c: any) => [c.id, c]));
    const readCursorByThread = new Map<string, string>(
      readStates.map((rs: any) => [rs.thread_id, rs.last_read_at]),
    );

    const pendingReviewClients = clients
      .filter((c: any) => c.status === 'pending_review')
      .map((c: any) => ({
        id: c.id,
        fullName: c.full_name,
        email: c.email,
        primaryGoals: c.primary_goals,
        preferHomeNurse: c.prefer_home_nurse,
        intakeNotes: c.intake_notes,
        submittedAt: c.intake_submitted_at,
      }));

    const onboardingClients = clients
      .filter((c: any) => c.status === 'approved_onboarding')
      .map((c: any) => {
        const clientSteps = steps.filter((s: any) => s.client_id === c.id);
        const remaining = clientSteps.filter((s: any) => !s.completed).map((s: any) => s.title);
        return {
          id: c.id,
          fullName: c.full_name,
          remainingOnboardingSteps: remaining,
        };
      });

    const activeAppointments = appointments
      .filter((a: any) => a.status === 'scheduled' || a.status === 'en_route')
      .map((a: any) => ({
        id: a.id,
        clientId: a.client_id,
        clientName: a.client_name,
        type: a.type,
        title: a.title,
        dateLabel: a.date_label,
        timeSlot: a.time_slot,
        status: a.status,
        nurseName: a.nurse_name ?? null,
        locationOrLink: a.location_or_link,
        peptideName: a.peptide_name ?? null,
        dosage: a.dosage ?? null,
      }));

    const unreadThreads = threads
      .map((t: any) => {
        const cursor = readCursorByThread.get(t.id);
        const threadMsgs = messages.filter((m: any) => m.thread_id === t.id);
        const unreadCount = threadMsgs.filter((m: any) => {
          if (m.sender_role === 'provider' && m.sender_id === this.providerSenderId) return false;
          if (!cursor) return true;
          return m.created_at > cursor;
        }).length;
        return {
          threadId: t.id,
          threadKind: t.thread_kind,
          clientId: t.client_id,
          clientName: clientMap.get(t.client_id)?.full_name ?? t.client_id,
          subject: t.subject,
          unreadCount,
          lastMessagePreview: t.last_message_preview,
          lastSenderRole: t.last_sender_role,
          lastMessageAt: t.last_message_at,
        };
      })
      .filter((t) => t.unreadCount > 0);

    const lowVialAlerts = peptides
      .filter((p: any) => typeof p.vial_remaining_pct === 'number' && p.vial_remaining_pct <= 25)
      .map((p: any) => ({
        clientId: p.client_id,
        clientName: clientMap.get(p.client_id)?.full_name ?? p.client_id,
        peptideName: p.name,
        dosage: p.dosage,
        vialRemainingPct: p.vial_remaining_pct,
      }));

    const flaggedLogs = logs
      .filter((l: any) => l.status === 'flagged' || l.status === 'skipped')
      .slice(0, 10)
      .map((l: any) => ({
        clientId: l.client_id,
        clientName: clientMap.get(l.client_id)?.full_name ?? l.client_id,
        logDate: l.log_date,
        status: l.status,
        blockType: l.block_type,
        metricValue: l.metric_value,
        entry: l.entry,
      }));

    const openInvites = invites
      .filter((i: any) => i.status === 'sent' || i.status === 'opened')
      .map((i: any) => ({
        id: i.id,
        token: i.token,
        inviteUrl: `${this.siteUrl}/qualify/${i.token}`,
        recipientName: i.recipient_name,
        status: i.status,
        programId: i.program_id,
      }));

    const actionItems: string[] = [];
    if (pendingReviewClients.length > 0) {
      actionItems.push(
        `Review and approve ${pendingReviewClients.length} pending intake(s): ${pendingReviewClients.map((c) => c.fullName).join(', ')}`,
      );
    }
    if (unreadThreads.length > 0) {
      const totalUnread = unreadThreads.reduce((acc, t) => acc + t.unreadCount, 0);
      actionItems.push(
        `Reply to ${totalUnread} unread message(s) across ${unreadThreads.length} thread(s): ${unreadThreads.map((t) => t.clientName).join(', ')}`,
      );
    }
    if (activeAppointments.length > 0) {
      actionItems.push(`${activeAppointments.length} upcoming/active appointment(s) on the calendar`);
    }
    if (lowVialAlerts.length > 0) {
      actionItems.push(
        `Check peptide refill(s) for ${lowVialAlerts.map((v) => `${v.clientName} (${v.peptideName} at ${v.vialRemainingPct}%)`).join(', ')}`,
      );
    }
    if (flaggedLogs.length > 0) {
      actionItems.push(`Review ${flaggedLogs.length} flagged/skipped client protocol log(s)`);
    }
    if (actionItems.length === 0) {
      actionItems.push('All caught up! No urgent intakes, unread messages, or alerts.');
    }

    return {
      generatedAt: new Date().toISOString(),
      operator: this.providerSenderName,
      webPortalUrl: this.siteUrl,
      summaryCounts: {
        totalClients: clients.length,
        activeClients: clients.filter((c: any) => c.status === 'active').length,
        pendingReviews: pendingReviewClients.length,
        onboardingClients: onboardingClients.length,
        activePrograms: programs.filter((p: any) => p.status === 'published').length,
        upcomingAppointments: activeAppointments.length,
        unreadThreads: unreadThreads.length,
        lowVialAlerts: lowVialAlerts.length,
        flaggedLogs: flaggedLogs.length,
      },
      actionItems,
      pendingReviewClients,
      unreadThreads,
      upcomingAppointments: activeAppointments,
      onboardingClients,
      lowVialAlerts,
      flaggedLogs,
      openQualificationInvites: openInvites,
    };
  }

  // ---------------------------------------------------------------------------
  // 2. Clients
  // ---------------------------------------------------------------------------

  async listClients(filters?: { status?: QualificationStatus; search?: string }) {
    let query = this.supabase
      .from('clients')
      .select(
        'id, full_name, email, phone, location, occupation, status, primary_goals, prefer_home_nurse, provider_note, joined_at',
      )
      .order('joined_at', { ascending: false });

    if (filters?.status) {
      query = query.eq('status', filters.status);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim();
      query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,location.ilike.%${q}%`);
    }

    const [{ data: clients, error }, { data: clientPrograms }] = await Promise.all([
      query,
      this.supabase.from('client_programs').select('client_id, program_id'),
    ]);
    if (error) throw error;

    const programsByClient = new Map<string, string[]>();
    for (const cp of clientPrograms ?? []) {
      const list = programsByClient.get(cp.client_id) ?? [];
      list.push(cp.program_id);
      programsByClient.set(cp.client_id, list);
    }

    return (clients ?? []).map((c: any) => ({
      id: c.id,
      fullName: c.full_name,
      email: c.email,
      phone: c.phone,
      location: c.location,
      occupation: c.occupation,
      status: c.status,
      primaryGoals: c.primary_goals,
      preferHomeNurse: c.prefer_home_nurse,
      assignedProgramIds: programsByClient.get(c.id) ?? [],
      providerNote: c.provider_note,
      joinedAt: c.joined_at,
    }));
  }

  async getClientDetails(identifier: string) {
    const client = await this.resolveClient(identifier);

    const [stepsRes, peptidesRes, cpRes, enrollRes, apptsRes, logsRes, threadsRes] =
      await Promise.all([
        this.supabase
          .from('client_onboarding_steps')
          .select('*')
          .eq('client_id', client.id)
          .order('sort_order', { ascending: true }),
        this.supabase.from('client_peptides').select('*').eq('client_id', client.id),
        this.supabase.from('client_programs').select('program_id').eq('client_id', client.id),
        this.supabase
          .from('program_enrollments')
          .select('*')
          .eq('client_id', client.id)
          .order('start_date', { ascending: false }),
        this.supabase
          .from('appointments')
          .select('*')
          .eq('client_id', client.id)
          .order('created_at', { ascending: false }),
        this.supabase
          .from('client_program_logs')
          .select('*')
          .eq('client_id', client.id)
          .order('logged_at', { ascending: false })
          .limit(20),
        this.supabase.from('message_threads').select('*').eq('client_id', client.id),
      ]);

    const programIds = Array.from(
      new Set([
        ...(cpRes.data ?? []).map((r: any) => r.program_id),
        ...(enrollRes.data ?? []).map((r: any) => r.program_id),
      ]),
    );

    const programsRes =
      programIds.length > 0
        ? await this.supabase
            .from('programs')
            .select('id, title, kind, duration_weeks')
            .in('id', programIds)
        : { data: [] };

    return {
      client: {
        id: client.id,
        fullName: client.full_name,
        email: client.email,
        phone: client.phone,
        location: client.location,
        occupation: client.occupation,
        status: client.status,
        joinedAt: client.joined_at,
        providerNote: client.provider_note,
        intake: {
          inviteCode: client.invite_code,
          primaryGoals: client.primary_goals,
          scheduleStyle: client.schedule_style,
          allergies: client.allergies,
          currentMedications: client.current_medications,
          preferHomeNurse: client.prefer_home_nurse,
          notes: client.intake_notes,
          submittedAt: client.intake_submitted_at,
        },
      },
      onboardingSteps: (stepsRes.data ?? []).map((s: any) => ({
        key: s.step_key,
        title: s.title,
        completed: s.completed,
      })),
      activePeptides: (peptidesRes.data ?? []).map((p: any) => ({
        id: p.id,
        name: p.name,
        dosage: p.dosage,
        frequency: p.frequency,
        timing: p.timing,
        route: p.route,
        administeredBy: p.administered_by,
        status: p.status,
        vialRemainingPct: p.vial_remaining_pct,
        takenToday: p.taken_today,
      })),
      programs: programsRes.data ?? [],
      enrollments: (enrollRes.data ?? []).map((e: any) => ({
        id: e.id,
        programId: e.program_id,
        status: e.status,
        startDate: e.start_date,
        clinicianNotes: e.clinician_notes,
      })),
      appointments: (apptsRes.data ?? []).map((a: any) => ({
        id: a.id,
        title: a.title,
        type: a.type,
        dateLabel: a.date_label,
        timeSlot: a.time_slot,
        status: a.status,
        nurseName: a.nurse_name,
        locationOrLink: a.location_or_link,
      })),
      recentLogs: (logsRes.data ?? []).slice(0, 10).map((l: any) => ({
        logDate: l.log_date,
        programDay: l.program_day,
        blockType: l.block_type,
        status: l.status,
        metricValue: l.metric_value,
        entry: l.entry,
      })),
      messageThreads: (threadsRes.data ?? []).map((t: any) => ({
        id: t.id,
        threadKind: t.thread_kind,
        subject: t.subject,
        lastMessagePreview: t.last_message_preview,
        lastMessageAt: t.last_message_at,
      })),
    };
  }

  async approveClient(
    identifier: string,
    options?: { nextStatus?: 'approved_onboarding' | 'active'; providerNote?: string },
  ) {
    const client = await this.resolveClient(identifier);
    const nextStatus = options?.nextStatus ?? 'approved_onboarding';
    const nextNote = options?.providerNote ?? client.provider_note;

    const { error: clientErr } = await this.supabase
      .from('clients')
      .update({ status: nextStatus, provider_note: nextNote })
      .eq('id', client.id);
    if (clientErr) throw clientErr;

    await this.supabase
      .from('client_onboarding_steps')
      .update({ completed: true })
      .eq('client_id', client.id)
      .in('step_key', ['step-intake', 'step-review']);

    return {
      ok: true,
      clientId: client.id,
      fullName: client.full_name,
      previousStatus: client.status,
      newStatus: nextStatus,
      providerNote: nextNote,
    };
  }

  async updateClientNote(identifier: string, providerNote: string) {
    const client = await this.resolveClient(identifier);
    const { error } = await this.supabase
      .from('clients')
      .update({ provider_note: providerNote })
      .eq('id', client.id);
    if (error) throw error;

    return {
      ok: true,
      clientId: client.id,
      fullName: client.full_name,
      providerNote,
    };
  }

  // ---------------------------------------------------------------------------
  // 3. Calendar & Appointments
  // ---------------------------------------------------------------------------

  async listAppointments(filters?: {
    status?: AppointmentStatus | 'upcoming';
    type?: AppointmentType;
    client?: string;
    nurse?: string;
    dateQuery?: string;
  }) {
    let query = this.supabase
      .from('appointments')
      .select('*')
      .order('created_at', { ascending: false });

    if (filters?.status === 'upcoming') {
      query = query.in('status', ['scheduled', 'en_route']);
    } else if (filters?.status) {
      query = query.eq('status', filters.status);
    }

    if (filters?.type) {
      query = query.eq('type', filters.type);
    }

    if (filters?.client?.trim()) {
      const client = await this.resolveClient(filters.client);
      query = query.eq('client_id', client.id);
    }

    if (filters?.nurse?.trim()) {
      const nurse = await this.resolveNurse(filters.nurse);
      query = query.eq('nurse_id', nurse.id);
    }

    if (filters?.dateQuery?.trim()) {
      query = query.ilike('date_label', `%${filters.dateQuery.trim()}%`);
    }

    const { data, error } = await query;
    if (error) throw error;

    return (data ?? []).map((a: any) => ({
      id: a.id,
      clientId: a.client_id,
      clientName: a.client_name,
      type: a.type,
      title: a.title,
      dateLabel: a.date_label,
      timeSlot: a.time_slot,
      locationOrLink: a.location_or_link,
      nurseId: a.nurse_id,
      nurseName: a.nurse_name,
      peptideName: a.peptide_name,
      dosage: a.dosage,
      status: a.status,
      notes: a.notes,
      clinicalVisitNote: a.clinical_visit_note,
    }));
  }

  async listNurses(availableOnly?: boolean) {
    let query = this.supabase.from('nurses').select('*').order('full_name', { ascending: true });
    if (availableOnly) {
      query = query.eq('available', true);
    }
    const { data, error } = await query;
    if (error) throw error;

    return (data ?? []).map((n: any) => ({
      id: n.id,
      fullName: n.full_name,
      credentials: n.credentials,
      specialty: n.specialty,
      serviceArea: n.service_area,
      rating: Number(n.rating),
      completedVisits: n.completed_visits,
      available: n.available,
      bio: n.bio,
    }));
  }

  async scheduleAppointment(input: ScheduleAppointmentInput) {
    const client = await this.resolveClient(input.client);
    const nurse = input.nurse ? await this.resolveNurse(input.nurse) : undefined;

    const id = makeId('appt');
    const locationOrLink =
      input.locationOrLink?.trim() ||
      (input.type === 'telehealth_consult'
        ? 'NovaLife Private Video Room'
        : client.location || 'Client Residence');

    const row = {
      id,
      client_id: client.id,
      client_name: client.full_name,
      type: input.type,
      title: input.title.trim(),
      date_label: input.dateLabel.trim(),
      time_slot: input.timeSlot.trim(),
      location_or_link: locationOrLink,
      nurse_id: nurse?.id ?? null,
      nurse_name: nurse?.full_name ?? null,
      peptide_name: input.peptideName?.trim() || null,
      dosage: input.dosage?.trim() || null,
      status: 'scheduled',
      notes: input.notes?.trim() || null,
      clinical_visit_note: null,
      enrollment_id: null,
      milestone_block_id: null,
    };

    const { error } = await this.supabase.from('appointments').insert(row);
    if (error) throw error;

    await this.supabase
      .from('client_onboarding_steps')
      .update({ completed: true })
      .eq('client_id', client.id)
      .eq('step_key', 'step-kickoff');

    let notificationMessage: Record<string, any> | undefined;
    if (input.notifyClient) {
      const nurseBit = nurse ? ` with ${nurse.full_name}` : '';
      const msgBody = `Your appointment "${row.title}"${nurseBit} is scheduled for ${row.date_label} at ${row.time_slot} (${row.location_or_link}).`;
      notificationMessage = await this.sendMessageToClient({
        client: client.id,
        body: msgBody,
        appointmentId: id,
      });
    }

    return {
      ok: true,
      appointment: {
        id,
        clientId: client.id,
        clientName: client.full_name,
        type: row.type,
        title: row.title,
        dateLabel: row.date_label,
        timeSlot: row.time_slot,
        locationOrLink: row.location_or_link,
        nurseId: row.nurse_id,
        nurseName: row.nurse_name,
        peptideName: row.peptide_name,
        dosage: row.dosage,
        status: row.status,
        notes: row.notes,
      },
      notificationMessage,
    };
  }

  async updateAppointment(input: UpdateAppointmentInput) {
    const { data: existing, error: findErr } = await this.supabase
      .from('appointments')
      .select('*')
      .eq('id', input.appointmentId)
      .maybeSingle();
    if (findErr) throw findErr;
    if (!existing) throw new Error(`Appointment "${input.appointmentId}" not found.`);

    const patch: Record<string, unknown> = {};
    if (input.status !== undefined) patch.status = input.status;
    if (input.dateLabel !== undefined) patch.date_label = input.dateLabel.trim();
    if (input.timeSlot !== undefined) patch.time_slot = input.timeSlot.trim();
    if (input.locationOrLink !== undefined) patch.location_or_link = input.locationOrLink.trim();
    if (input.notes !== undefined) patch.notes = input.notes.trim();
    if (input.clinicalVisitNote !== undefined)
      patch.clinical_visit_note = input.clinicalVisitNote.trim();

    if (input.nurse !== undefined) {
      if (input.nurse.trim() === '') {
        patch.nurse_id = null;
        patch.nurse_name = null;
      } else {
        const nurse = await this.resolveNurse(input.nurse);
        patch.nurse_id = nurse.id;
        patch.nurse_name = nurse.full_name;
      }
    }

    const { data: updated, error: updErr } = await this.supabase
      .from('appointments')
      .update(patch)
      .eq('id', input.appointmentId)
      .select('*')
      .single();
    if (updErr) throw updErr;

    return {
      ok: true,
      appointment: {
        id: updated.id,
        clientId: updated.client_id,
        clientName: updated.client_name,
        type: updated.type,
        title: updated.title,
        dateLabel: updated.date_label,
        timeSlot: updated.time_slot,
        locationOrLink: updated.location_or_link,
        nurseId: updated.nurse_id,
        nurseName: updated.nurse_name,
        status: updated.status,
        notes: updated.notes,
        clinicalVisitNote: updated.clinical_visit_note,
      },
    };
  }

  // ---------------------------------------------------------------------------
  // 4. Programs & Program OS
  // ---------------------------------------------------------------------------

  async listPrograms(filters?: { kind?: ProgramKind; status?: string; search?: string }) {
    let query = this.supabase
      .from('programs')
      .select('*')
      .order('created_at', { ascending: false });

    if (filters?.kind) query = query.eq('kind', filters.kind);
    if (filters?.status) query = query.eq('status', filters.status);
    if (filters?.search?.trim()) {
      const q = filters.search.trim();
      query = query.or(`title.ilike.%${q}%,subtitle.ilike.%${q}%,category.ilike.%${q}%`);
    }

    const [{ data: programs, error }, { data: enrollments }] = await Promise.all([
      query,
      this.supabase.from('program_enrollments').select('program_id, status'),
    ]);
    if (error) throw error;

    const activeCountByProgram = new Map<string, number>();
    for (const e of enrollments ?? []) {
      if (e.status === 'active') {
        activeCountByProgram.set(e.program_id, (activeCountByProgram.get(e.program_id) ?? 0) + 1);
      }
    }

    return (programs ?? []).map((p: any) => ({
      id: p.id,
      title: p.title,
      subtitle: p.subtitle,
      kind: p.kind,
      category: p.category,
      status: p.status,
      durationWeeks: p.duration_weeks,
      targetAudience: p.target_audience,
      includesNurseSupport: p.includes_nurse_support,
      requiresQualification: p.requires_qualification,
      latestVersionId: p.latest_version_id,
      peptideCount: Array.isArray(p.peptides) ? p.peptides.length : 0,
      activeEnrollments: activeCountByProgram.get(p.id) ?? 0,
      webUrl: `${this.siteUrl}/programs/${p.id}`,
      summary: p.summary,
    }));
  }

  async getProgramDetails(identifier: string) {
    const program = await this.resolveProgram(identifier);

    const versionId = program.latest_version_id;
    const [versionsRes, enrollmentsRes] = await Promise.all([
      this.supabase
        .from('program_versions')
        .select('*')
        .eq('program_id', program.id)
        .order('version_number', { ascending: false }),
      this.supabase
        .from('program_enrollments')
        .select('id, client_id, status, start_date, clinician_notes')
        .eq('program_id', program.id),
    ]);

    const latestVersion =
      (versionsRes.data ?? []).find((v: any) => v.id === versionId) ?? (versionsRes.data ?? [])[0];

    let tabs: any[] = [];
    let phases: any[] = [];
    let blocks: any[] = [];

    if (latestVersion) {
      const [tabsRes, phasesRes, blocksRes] = await Promise.all([
        this.supabase
          .from('program_tabs')
          .select('*')
          .eq('program_version_id', latestVersion.id)
          .order('sort_order', { ascending: true }),
        this.supabase
          .from('program_phases')
          .select('*')
          .eq('program_version_id', latestVersion.id)
          .order('phase_index', { ascending: true }),
        this.supabase
          .from('program_blocks')
          .select('*')
          .eq('program_version_id', latestVersion.id)
          .order('sort_order', { ascending: true }),
      ]);
      tabs = tabsRes.data ?? [];
      phases = phasesRes.data ?? [];
      blocks = blocksRes.data ?? [];
    }

    return {
      program: {
        id: program.id,
        title: program.title,
        subtitle: program.subtitle,
        kind: program.kind,
        category: program.category,
        status: program.status,
        durationWeeks: program.duration_weeks,
        targetAudience: program.target_audience,
        summary: program.summary,
        highlights: program.highlights ?? [],
        includesNurseSupport: program.includes_nurse_support,
        requiresQualification: program.requires_qualification,
        peptides: program.peptides ?? [],
        products: program.products ?? [],
        webUrl: `${this.siteUrl}/programs/${program.id}`,
      },
      latestVersion: latestVersion
        ? {
            id: latestVersion.id,
            versionNumber: latestVersion.version_number,
            status: latestVersion.status,
            durationDays: latestVersion.duration_days,
            tabs: tabs.map((t: any) => ({
              id: t.id,
              title: t.title,
              layout: t.layout,
              sortOrder: t.sort_order,
            })),
            phases: phases.map((ph: any) => ({
              id: ph.id,
              phaseIndex: ph.phase_index,
              title: ph.title,
              goal: ph.goal,
              startDay: ph.start_day,
              endDay: ph.end_day,
            })),
            blocks: blocks.map((b: any) => ({
              id: b.id,
              blockType: b.block_type,
              pillar: b.pillar,
              title: b.title,
              subtitle: b.subtitle,
              schedule: b.schedule,
              payload: b.payload,
              isRequired: b.is_required,
            })),
          }
        : null,
      enrollments: enrollmentsRes.data ?? [],
    };
  }

  async createProgram(input: CreateProgramInput) {
    const programId = makeId('prog');
    const versionId = `${programId}-v1`;
    const phaseId = `${versionId}-ph1`;
    const protocolTabId = `${versionId}-tab-protocol`;
    const guidanceTabId = `${versionId}-tab-guidance`;
    const logsTabId = `${versionId}-tab-logs`;

    const kind: ProgramKind = input.kind ?? (input.assignToClient ? 'custom' : 'basic_template');
    const durationWeeks = Math.max(1, input.durationWeeks ?? 8);
    const durationDays = durationWeeks * 7;
    const category =
      input.category?.trim() ||
      (kind === 'open_lifestyle'
        ? 'Executive Longevity'
        : kind === 'custom'
          ? 'Custom Concierge'
          : 'Clinical Foundation');

    const peptides = (input.peptides ?? []).map((p) => ({
      name: p.name.trim(),
      category: p.category?.trim() || 'Peptide Protocol',
      dosage: p.dosage.trim(),
      frequency: p.frequency?.trim() || 'Daily',
      timing: p.timing?.trim() || 'Morning · Fasted',
      route: p.route ?? 'SubQ Injection',
      administeredBy: p.administeredBy ?? 'self',
      instructions: p.instructions?.trim() || 'Follow clinician administration instructions.',
    }));

    const products = (input.products ?? []).map((prod) => ({
      id: makeId('prod'),
      name: prod.name.trim(),
      category: prod.category,
      cadence: prod.cadence.trim(),
    }));

    const assignedClient = input.assignToClient
      ? await this.resolveClient(input.assignToClient)
      : undefined;

    const { error: progErr } = await this.supabase.from('programs').insert({
      id: programId,
      title: input.title.trim(),
      subtitle: input.subtitle?.trim() || 'Custom NovaLife care protocol',
      kind,
      category,
      status: 'published',
      latest_version_id: null,
      cover_accent: '#10281E',
      target_audience: input.targetAudience?.trim() || 'Private Clients',
      duration_weeks: durationWeeks,
      summary: input.summary.trim(),
      highlights: (input.highlights ?? []).filter((h) => h.trim().length > 0),
      includes_nurse_support: Boolean(input.includesNurseSupport),
      requires_qualification: Boolean(input.requiresQualification),
      qualification_flow_id: input.requiresQualification ? (input.qualificationFlowId ?? null) : null,
      peptides,
      products,
      assigned_client_id: assignedClient?.id ?? null,
    });
    if (progErr) throw progErr;

    const { error: verErr } = await this.supabase.from('program_versions').insert({
      id: versionId,
      program_id: programId,
      version_number: 1,
      status: 'published',
      duration_days: durationDays,
      changelog: 'Initial version created via NovaLife MCP.',
      published_at: new Date().toISOString(),
    });
    if (verErr) throw verErr;

    const tabs = [
      {
        id: protocolTabId,
        program_version_id: versionId,
        title: 'Protocol',
        subtitle: 'Daily schedule & clinical actions',
        layout: 'flow',
        sort_order: 0,
      },
      {
        id: guidanceTabId,
        program_version_id: versionId,
        title: 'Guidance',
        subtitle: 'Briefings, playbooks & nutrition',
        layout: 'collection',
        sort_order: 1,
      },
      {
        id: logsTabId,
        program_version_id: versionId,
        title: 'Check-Ins',
        subtitle: 'Telemetry & outcome logs',
        layout: 'logs',
        sort_order: 2,
      },
    ];
    const { error: tabsErr } = await this.supabase.from('program_tabs').insert(tabs);
    if (tabsErr) throw tabsErr;

    const { error: phaseErr } = await this.supabase.from('program_phases').insert({
      id: phaseId,
      program_version_id: versionId,
      phase_index: 1,
      title: 'Phase 1: Core Protocol',
      goal: input.summary.trim() || 'Build daily consistency and track baseline outcomes.',
      start_day: 1,
      end_day: durationDays,
    });
    if (phaseErr) throw phaseErr;

    const blockRows: Record<string, unknown>[] = [];
    let sortOrder = 0;

    for (const pep of peptides) {
      blockRows.push({
        id: makeId('blk'),
        program_version_id: versionId,
        phase_id: phaseId,
        tab_id: protocolTabId,
        block_type: 'medication_protocol',
        pillar: 'clinical',
        authority: 'clinician_locked',
        title: `${pep.name} · ${pep.dosage}`,
        subtitle: `${pep.frequency} · ${pep.route}`,
        sort_order: sortOrder++,
        schedule: {
          recurrence: 'daily',
          startDay: 1,
          endDay: durationDays,
          timeWindow: 'morning_fasted',
        },
        payload: {
          compoundName: pep.name,
          conflictKey: normalizeConflictKey(pep.name),
          category: pep.category,
          dosage: pep.dosage,
          route: pep.route,
          administeredBy: pep.administeredBy,
          instructions: pep.instructions,
        },
        is_required: true,
      });
    }

    for (const blk of input.blocks ?? []) {
      const tabId =
        blk.blockType === 'structured_checkin_log'
          ? logsTabId
          : blk.blockType === 'video_briefing' ||
              blk.blockType === 'resource_guide' ||
              blk.blockType === 'peptide_intro'
            ? guidanceTabId
            : protocolTabId;

      blockRows.push({
        id: makeId('blk'),
        program_version_id: versionId,
        phase_id: phaseId,
        tab_id: tabId,
        block_type: blk.blockType,
        pillar: blk.pillar ?? defaultPillarForBlockType(blk.blockType),
        authority: defaultAuthorityForBlockType(blk.blockType),
        title: blk.title.trim(),
        subtitle: blk.subtitle?.trim() || '',
        sort_order: sortOrder++,
        schedule: {
          recurrence: blk.recurrence ?? 'daily',
          startDay: blk.startDay ?? 1,
          endDay: blk.endDay ?? durationDays,
          weekdays: blk.weekdays,
          timeWindow: blk.timeWindow ?? 'morning_fasted',
        },
        payload: buildDefaultPayload(blk),
        is_required: blk.isRequired ?? true,
      });
    }

    if (blockRows.length > 0) {
      const { error: blkErr } = await this.supabase.from('program_blocks').insert(blockRows);
      if (blkErr) throw blkErr;
    }

    const { error: linkErr } = await this.supabase
      .from('programs')
      .update({ latest_version_id: versionId })
      .eq('id', programId);
    if (linkErr) throw linkErr;

    let assignmentResult: Record<string, any> | undefined;
    if (assignedClient) {
      assignmentResult = await this.assignProgramToClient({
        client: assignedClient.id,
        program: programId,
        clinicianNotes: 'Custom program assigned at creation.',
        notifyClient: Boolean(input.welcomeMessage),
        messageBody: input.welcomeMessage,
      });
    }

    return {
      ok: true,
      program: {
        id: programId,
        title: input.title.trim(),
        subtitle: input.subtitle?.trim() || 'Custom NovaLife care protocol',
        kind,
        category,
        durationWeeks,
        latestVersionId: versionId,
        blocksCreated: blockRows.length,
        peptidesCount: peptides.length,
        webUrl: `${this.siteUrl}/programs/${programId}`,
      },
      assignment: assignmentResult,
    };
  }

  async addProgramBlock(input: AddProgramBlockInput) {
    const program = await this.resolveProgram(input.program);
    const versionId = program.latest_version_id;
    if (!versionId) {
      throw new Error(`Program "${program.title}" does not have a published version yet.`);
    }

    const [versionRes, tabsRes, phasesRes, blocksRes] = await Promise.all([
      this.supabase.from('program_versions').select('*').eq('id', versionId).single(),
      this.supabase.from('program_tabs').select('*').eq('program_version_id', versionId).order('sort_order'),
      this.supabase.from('program_phases').select('*').eq('program_version_id', versionId).order('phase_index'),
      this.supabase.from('program_blocks').select('sort_order').eq('program_version_id', versionId),
    ]);

    if (versionRes.error) throw versionRes.error;
    const version = versionRes.data;
    const phases = phasesRes.data ?? [];
    const tabs = tabsRes.data ?? [];
    const targetPhase =
      phases.find((p: any) => p.phase_index === (input.phaseIndex ?? 1)) ?? phases[0];

    const blk = input.block;
    const targetTab =
      blk.blockType === 'structured_checkin_log'
        ? (tabs.find((t: any) => t.layout === 'logs') ?? tabs[0])
        : blk.blockType === 'video_briefing' ||
            blk.blockType === 'resource_guide' ||
            blk.blockType === 'peptide_intro'
          ? (tabs.find((t: any) => t.layout === 'collection') ?? tabs[0])
          : (tabs.find((t: any) => t.layout === 'flow') ?? tabs[0]);

    const maxSort = (blocksRes.data ?? []).reduce(
      (max: number, b: any) => Math.max(max, Number(b.sort_order ?? 0)),
      -1,
    );

    const blockId = makeId('blk');
    const row = {
      id: blockId,
      program_version_id: versionId,
      phase_id: targetPhase?.id ?? null,
      tab_id: targetTab?.id ?? null,
      block_type: blk.blockType,
      pillar: blk.pillar ?? defaultPillarForBlockType(blk.blockType),
      authority: defaultAuthorityForBlockType(blk.blockType),
      title: blk.title.trim(),
      subtitle: blk.subtitle?.trim() || '',
      sort_order: maxSort + 1,
      schedule: {
        recurrence: blk.recurrence ?? 'daily',
        startDay: blk.startDay ?? targetPhase?.start_day ?? 1,
        endDay: blk.endDay ?? targetPhase?.end_day ?? version.duration_days,
        weekdays: blk.weekdays,
        timeWindow: blk.timeWindow ?? 'morning_fasted',
      },
      payload: buildDefaultPayload(blk),
      is_required: blk.isRequired ?? true,
    };

    const { error } = await this.supabase.from('program_blocks').insert(row);
    if (error) throw error;

    return {
      ok: true,
      programId: program.id,
      programTitle: program.title,
      block: {
        id: blockId,
        blockType: row.block_type,
        title: row.title,
        subtitle: row.subtitle,
        schedule: row.schedule,
      },
    };
  }

  async assignProgramToClient(input: AssignProgramInput) {
    const client = await this.resolveClient(input.client);
    const program = await this.resolveProgram(input.program);

    const { data: existingEnrollments, error: enrErr } = await this.supabase
      .from('program_enrollments')
      .select('*')
      .eq('client_id', client.id)
      .eq('program_id', program.id)
      .eq('status', 'active');
    if (enrErr) throw enrErr;

    let versionId: string | null = program.latest_version_id ?? null;
    if (!versionId) {
      const { data: versions } = await this.supabase
        .from('program_versions')
        .select('id')
        .eq('program_id', program.id)
        .order('version_number', { ascending: false })
        .limit(1);
      versionId = versions?.[0]?.id ?? null;
    }

    let enrollmentId = existingEnrollments?.[0]?.id;
    let createdNewEnrollment = false;

    if (!enrollmentId && versionId) {
      enrollmentId = makeId('enr');
      const { error: insertEnrErr } = await this.supabase.from('program_enrollments').insert({
        id: enrollmentId,
        client_id: client.id,
        program_id: program.id,
        program_version_id: versionId,
        status: 'active',
        start_date: input.startDate ?? toISODate(),
        timezone: 'America/Los_Angeles',
        paused_at: null,
        paused_days_total: 0,
        assigned_by: 'provider',
        clinician_notes: input.clinicianNotes ?? '',
      });
      if (insertEnrErr) throw insertEnrErr;
      createdNewEnrollment = true;
    }

    const { error: cpErr } = await this.supabase
      .from('client_programs')
      .upsert(
        { client_id: client.id, program_id: program.id },
        { onConflict: 'client_id,program_id' },
      );
    if (cpErr) throw cpErr;

    const programPeptides = Array.isArray(program.peptides) ? program.peptides : [];
    const addedPeptides: string[] = [];
    if (programPeptides.length > 0) {
      const { data: existingPeps } = await this.supabase
        .from('client_peptides')
        .select('name')
        .eq('client_id', client.id);
      const existingNames = new Set(
        (existingPeps ?? []).map((p: any) => String(p.name).toLowerCase().trim()),
      );

      const toInsert = programPeptides
        .filter((bp: any) => !existingNames.has(String(bp.name).toLowerCase().trim()))
        .map((bp: any) => {
          addedPeptides.push(bp.name);
          return {
            id: makeId('pep'),
            client_id: client.id,
            name: bp.name,
            category: bp.category ?? 'Peptide Protocol',
            dosage: bp.dosage ?? 'As prescribed',
            frequency: bp.frequency ?? 'Daily',
            timing: bp.timing ?? 'Morning · Fasted',
            route: bp.route ?? 'SubQ Injection',
            administered_by: bp.administeredBy ?? 'self',
            status: 'active',
            vial_remaining_pct: 100,
            instructions: bp.instructions ?? 'Follow protocol instructions.',
            taken_today: false,
            last_taken_at: null,
          };
        });

      if (toInsert.length > 0) {
        const { error: pepErr } = await this.supabase.from('client_peptides').insert(toInsert);
        if (pepErr) throw pepErr;
      }
    }

    const programUrl = `${this.siteUrl}/programs/${program.id}`;
    let notificationMessage: Record<string, any> | undefined;
    if (input.notifyClient !== false && (input.notifyClient || input.messageBody)) {
      const body =
        input.messageBody?.trim() ||
        `Hi ${client.full_name.split(' ')[0]}, I've just assigned your "${program.title}" program (${program.duration_weeks} weeks) in NovaLife. Open your Programs tab or view details at ${programUrl} and reply here with any questions.`;
      notificationMessage = await this.sendMessageToClient({
        client: client.id,
        body,
      });
    }

    return {
      ok: true,
      clientId: client.id,
      clientName: client.full_name,
      programId: program.id,
      programTitle: program.title,
      programUrl,
      enrollmentId: enrollmentId ?? null,
      createdNewEnrollment,
      addedPeptides,
      notificationMessage,
    };
  }

  async unassignProgramFromClient(clientIdentifier: string, programIdentifier: string) {
    const client = await this.resolveClient(clientIdentifier);
    const program = await this.resolveProgram(programIdentifier);

    const { error: enrErr } = await this.supabase
      .from('program_enrollments')
      .update({ status: 'archived' })
      .eq('client_id', client.id)
      .eq('program_id', program.id)
      .eq('status', 'active');
    if (enrErr) throw enrErr;

    const { error: cpErr } = await this.supabase
      .from('client_programs')
      .delete()
      .eq('client_id', client.id)
      .eq('program_id', program.id);
    if (cpErr) throw cpErr;

    return {
      ok: true,
      clientId: client.id,
      clientName: client.full_name,
      programId: program.id,
      programTitle: program.title,
      status: 'unassigned',
    };
  }

  // ---------------------------------------------------------------------------
  // 5. Messaging & Invites
  // ---------------------------------------------------------------------------

  async listMessageThreads(filters?: { unreadOnly?: boolean; client?: string }) {
    let clientIdFilter: string | undefined;
    if (filters?.client?.trim()) {
      const c = await this.resolveClient(filters.client);
      clientIdFilter = c.id;
    }

    let threadsQuery = this.supabase
      .from('message_threads')
      .select('*')
      .order('last_message_at', { ascending: false, nullsFirst: false });

    if (clientIdFilter) {
      threadsQuery = threadsQuery.eq('client_id', clientIdFilter);
    }

    const [threadsRes, clientsRes, nursesRes, messagesRes, readStatesRes] = await Promise.all([
      threadsQuery,
      this.supabase.from('clients').select('id, full_name'),
      this.supabase.from('nurses').select('id, full_name'),
      this.supabase.from('messages').select('thread_id, sender_role, sender_id, created_at'),
      this.supabase
        .from('thread_read_states')
        .select('thread_id, last_read_at')
        .eq('reader_role', 'provider')
        .eq('reader_id', this.providerSenderId),
    ]);

    if (threadsRes.error) throw threadsRes.error;

    const clientMap = new Map((clientsRes.data ?? []).map((c: any) => [c.id, c.full_name]));
    const nurseMap = new Map((nursesRes.data ?? []).map((n: any) => [n.id, n.full_name]));
    const readMap = new Map((readStatesRes.data ?? []).map((r: any) => [r.thread_id, r.last_read_at]));
    const allMessages = messagesRes.data ?? [];

    let list = (threadsRes.data ?? []).map((t: any) => {
      const cursor = readMap.get(t.id);
      const msgs = allMessages.filter((m: any) => m.thread_id === t.id);
      const unreadCount = msgs.filter((m: any) => {
        if (m.sender_role === 'provider' && m.sender_id === this.providerSenderId) return false;
        if (!cursor) return true;
        return m.created_at > cursor;
      }).length;

      return {
        threadId: t.id,
        threadKind: t.thread_kind,
        isOversightThread: t.thread_kind === 'nurse',
        clientId: t.client_id,
        clientName: clientMap.get(t.client_id) ?? t.client_id,
        nurseId: t.nurse_id,
        nurseName: t.nurse_id ? (nurseMap.get(t.nurse_id) ?? t.nurse_id) : null,
        subject: t.subject,
        messageCount: msgs.length,
        unreadCount,
        lastMessagePreview: t.last_message_preview,
        lastSenderRole: t.last_sender_role,
        lastMessageAt: t.last_message_at,
      };
    });

    if (filters?.unreadOnly) {
      list = list.filter((t) => t.unreadCount > 0);
    }

    return list;
  }

  async getThreadMessages(input: {
    threadId?: string;
    client?: string;
    limit?: number;
    markAsRead?: boolean;
  }) {
    let threadId = input.threadId?.trim();
    if (!threadId && input.client) {
      const client = await this.resolveClient(input.client);
      threadId = `thread-provider-${client.id}`;
    }
    if (!threadId) {
      throw new Error('Provide either threadId or client (ID or name).');
    }

    const { data: thread, error: threadErr } = await this.supabase
      .from('message_threads')
      .select('*')
      .eq('id', threadId)
      .maybeSingle();
    if (threadErr) throw threadErr;
    if (!thread) {
      return {
        threadId,
        exists: false,
        messages: [],
      };
    }

    const { data: messages, error: msgErr } = await this.supabase
      .from('messages')
      .select('*')
      .eq('thread_id', threadId)
      .order('created_at', { ascending: true })
      .limit(input.limit ?? 50);
    if (msgErr) throw msgErr;

    if (input.markAsRead) {
      await this.supabase.from('thread_read_states').upsert(
        {
          thread_id: threadId,
          reader_role: 'provider',
          reader_id: this.providerSenderId,
          last_read_at: new Date().toISOString(),
        },
        { onConflict: 'thread_id,reader_role,reader_id' },
      );
    }

    return {
      threadId: thread.id,
      exists: true,
      threadKind: thread.thread_kind,
      clientId: thread.client_id,
      nurseId: thread.nurse_id,
      subject: thread.subject,
      messages: (messages ?? []).map((m: any) => ({
        id: m.id,
        senderRole: m.sender_role,
        senderId: m.sender_id,
        senderName: m.sender_name,
        body: m.body,
        appointmentId: m.appointment_id,
        createdAt: m.created_at,
      })),
    };
  }

  async sendMessageToClient(input: SendMessageInput) {
    const trimmedBody = input.body.trim();
    if (!trimmedBody) throw new Error('Message body cannot be empty.');

    let threadId = input.threadId?.trim();
    let client: Record<string, any> | undefined;

    if (threadId) {
      const { data: existingThread, error: tErr } = await this.supabase
        .from('message_threads')
        .select('*')
        .eq('id', threadId)
        .maybeSingle();
      if (tErr) throw tErr;
      if (!existingThread) {
        throw new Error(`Message thread "${threadId}" not found.`);
      }
      const { data: cData } = await this.supabase
        .from('clients')
        .select('id, full_name')
        .eq('id', existingThread.client_id)
        .maybeSingle();
      client = cData ?? { id: existingThread.client_id, full_name: existingThread.client_id };
    } else {
      if (!input.client) {
        throw new Error('Provide either client (ID or name) or threadId.');
      }
      client = await this.resolveClient(input.client);
      threadId = `thread-provider-${client.id}`;

      const { data: existingThread } = await this.supabase
        .from('message_threads')
        .select('id')
        .eq('id', threadId)
        .maybeSingle();

      if (!existingThread) {
        const nowIso = new Date().toISOString();
        const { error: createThreadErr } = await this.supabase.from('message_threads').insert({
          id: threadId,
          thread_kind: 'provider',
          client_id: client.id,
          nurse_id: null,
          appointment_id: input.appointmentId ?? null,
          subject: input.subject?.trim() || `${client.full_name} · Care Concierge`,
          last_message_at: nowIso,
          last_message_preview: trimmedBody.slice(0, 140),
          last_sender_role: 'provider',
        });
        if (createThreadErr) throw createThreadErr;
      }
    }

    const nowIso = new Date().toISOString();
    const msgId = makeId('msg');
    const clientMsgId = makeId('cmsg');

    const { error: msgErr } = await this.supabase.from('messages').insert({
      id: msgId,
      thread_id: threadId,
      sender_role: 'provider',
      sender_id: this.providerSenderId,
      sender_name: this.providerSenderName,
      body: trimmedBody,
      appointment_id: input.appointmentId ?? null,
      client_message_id: clientMsgId,
      created_at: nowIso,
    });
    if (msgErr) throw msgErr;

    await this.supabase.from('thread_read_states').upsert(
      {
        thread_id: threadId,
        reader_role: 'provider',
        reader_id: this.providerSenderId,
        last_read_at: nowIso,
      },
      { onConflict: 'thread_id,reader_role,reader_id' },
    );

    return {
      ok: true,
      messageId: msgId,
      threadId,
      clientId: client?.id,
      clientName: client?.full_name,
      senderName: this.providerSenderName,
      body: trimmedBody,
      sentAt: nowIso,
    };
  }

  async sendQualificationInvite(input: SendQualificationInviteInput) {
    let flowId = input.flowId?.trim();
    if (!flowId) {
      const { data: flows, error: flowErr } = await this.supabase
        .from('qualification_flows')
        .select('id, title')
        .eq('status', 'published')
        .limit(1);
      if (flowErr) throw flowErr;
      flowId = flows?.[0]?.id;
      if (!flowId) {
        throw new Error('No published qualification flow found. Create or specify a flowId.');
      }
    }

    const program = input.program ? await this.resolveProgram(input.program) : undefined;
    const client = input.client ? await this.resolveClient(input.client) : undefined;

    const id = makeId('qinv');
    const token = makeToken();

    const { error } = await this.supabase.from('qualification_invites').insert({
      id,
      token,
      flow_id: flowId,
      program_id: program?.id ?? null,
      recipient_name: input.recipientName.trim(),
      recipient_email: input.recipientEmail?.trim() || client?.email || null,
      recipient_phone: input.recipientPhone?.trim() || client?.phone || null,
      personal_note: input.personalNote?.trim() || null,
      status: 'sent',
      client_id: client?.id ?? null,
    });
    if (error) throw error;

    const invitePath = `/qualify/${token}`;
    const inviteUrl = `${this.siteUrl}${invitePath}`;

    let notificationMessage: Record<string, any> | undefined;
    if (client && input.notifyClient !== false) {
      const programBit = program ? ` for ${program.title}` : '';
      const noteBit = input.personalNote?.trim() ? `\n\n${input.personalNote.trim()}` : '';
      notificationMessage = await this.sendMessageToClient({
        client: client.id,
        body: `Hi ${client.full_name.split(' ')[0]}, please complete your NovaLife clinical qualification${programBit} here: ${inviteUrl} (code: ${token}).${noteBit}`,
      });
    }

    return {
      ok: true,
      invite: {
        id,
        token,
        invitePath,
        inviteUrl,
        flowId,
        programId: program?.id ?? null,
        programTitle: program?.title ?? null,
        recipientName: input.recipientName.trim(),
        clientId: client?.id ?? null,
        status: 'sent',
      },
      notificationMessage,
    };
  }

  // ---------------------------------------------------------------------------
  // 6. Web-Native Booking, Links & Audit Tools
  // ---------------------------------------------------------------------------

  async getWebLinks(input?: { program?: string; inviteToken?: string }) {
    const program = input?.program ? await this.resolveProgram(input.program) : undefined;
    return {
      siteUrl: this.siteUrl,
      homeUrl: `${this.siteUrl}/`,
      programsDirectoryUrl: `${this.siteUrl}/programs`,
      onlineBookingUrl: program
        ? `${this.siteUrl}/book?program=${encodeURIComponent(program.id)}`
        : `${this.siteUrl}/book`,
      programDetailUrl: program ? `${this.siteUrl}/programs/${program.id}` : null,
      qualificationUrl: input?.inviteToken
        ? `${this.siteUrl}/qualify/${encodeURIComponent(input.inviteToken.trim())}`
        : null,
      providerDashboardUrl: `${this.siteUrl}/dashboard`,
      mcpEndpointUrl: `${this.siteUrl}/api/mcp`,
    };
  }

  async listBookingRequests(limit = 20) {
    const [{ data: appointments, error: aErr }, { data: clients, error: cErr }] = await Promise.all([
      this.supabase
        .from('appointments')
        .select('*')
        .in('status', ['scheduled', 'en_route'])
        .order('created_at', { ascending: false })
        .limit(limit),
      this.supabase
        .from('clients')
        .select('id, full_name, email, phone, status, invite_code, primary_goals, joined_at')
        .eq('invite_code', 'WEB-BOOKING')
        .order('joined_at', { ascending: false })
        .limit(limit),
    ]);
    if (aErr) throw aErr;
    if (cErr) throw cErr;

    return {
      upcomingBookings: (appointments ?? []).map((a: any) => ({
        id: a.id,
        clientId: a.client_id,
        clientName: a.client_name,
        type: a.type,
        title: a.title,
        dateLabel: a.date_label,
        timeSlot: a.time_slot,
        status: a.status,
        locationOrLink: a.location_or_link,
        notes: a.notes,
      })),
      recentWebProspects: (clients ?? []).map((c: any) => ({
        id: c.id,
        fullName: c.full_name,
        email: c.email,
        phone: c.phone,
        status: c.status,
        primaryGoals: c.primary_goals,
        joinedAt: c.joined_at,
      })),
    };
  }

  async manageBookingAvailability(input: {
    action: 'list' | 'upsert';
    slot?: BookingAvailabilitySlotInput;
  }) {
    if (input.action === 'list') {
      const { data, error } = await this.supabase
        .from('booking_availability')
        .select('*')
        .order('weekday', { ascending: true });
      if (error) throw error;

      return (data ?? []).map((row: any) => ({
        weekday: row.weekday,
        dayName: WEEKDAY_NAMES[row.weekday] ?? String(row.weekday),
        timeSlots: row.time_slots ?? [],
        appointmentTypes: row.appointment_types ?? [],
        active: row.active,
        note: row.note ?? '',
      }));
    }

    if (!input.slot) {
      throw new Error('slot is required when action is "upsert".');
    }

    const row = {
      weekday: input.slot.weekday,
      time_slots: input.slot.timeSlots,
      appointment_types: input.slot.appointmentTypes ?? [
        'telehealth_consult',
        'home_nurse_injection',
        'lab_baseline',
      ],
      active: input.slot.active ?? true,
      note: input.slot.note ?? '',
    };

    const { data, error } = await this.supabase
      .from('booking_availability')
      .upsert(row, { onConflict: 'weekday' })
      .select('*')
      .single();
    if (error) throw error;

    return {
      ok: true,
      weekday: data.weekday,
      dayName: WEEKDAY_NAMES[data.weekday] ?? String(data.weekday),
      timeSlots: data.time_slots,
      appointmentTypes: data.appointment_types,
      active: data.active,
      note: data.note,
    };
  }

  async getMcpActivityLog(limit = 25) {
    const { data, error } = await this.supabase
      .from('mcp_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(Math.min(100, Math.max(1, limit)));
    if (error) throw error;

    return (data ?? []).map((row: any) => ({
      id: row.id,
      actorUserId: row.actor_user_id,
      actorEmail: row.actor_email,
      actorRole: row.actor_role,
      toolName: row.tool_name,
      status: row.status,
      argumentsSummary: row.arguments_summary,
      errorMessage: row.error_message,
      transport: row.transport,
      createdAt: row.created_at,
    }));
  }
}
