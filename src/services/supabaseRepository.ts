import { INITIAL_APP_STATE } from '@/data/seed';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Json, Tables, TablesInsert } from '@/types/database';
import type {
  AdministrationRoute,
  Appointment,
  AppointmentStatus,
  AppointmentType,
  BlockAuthority,
  BlockScheduleRule,
  ClientOnboardingStep,
  ClientProfile,
  ClientProgramLog,
  EnrollmentBlockOverride,
  EnrollmentStatus,
  LogActor,
  LogStatus,
  NurseProfile,
  OverrideAction,
  PeptideItem,
  ProgramBlock,
  ProgramBlockType,
  ProgramEnrollment,
  ProgramKind,
  ProgramLogEntry,
  ProgramPeptideBlueprint,
  ProgramPhase,
  ProgramPillar,
  ProgramProduct,
  ProgramPublishStatus,
  ProgramQualificationSubmission,
  ProgramTab,
  ProgramTabLayout,
  ProgramTemplate,
  ProgramVersion,
  QualificationCategory,
  QualificationFlow,
  QualificationFlowStatus,
  QualificationInvite,
  QualificationInviteStatus,
  QualificationStatus,
  QualificationStep,
  StructuredQualificationResult,
  ChatMessage,
  MessageParticipantRole,
  MessageThread,
  MessageThreadKind,
  ThreadReadState,
} from '@/types/domain';

export interface RemoteWorkspaceData {
  clients: ClientProfile[];
  programs: ProgramTemplate[];
  programVersions: ProgramVersion[];
  enrollments: ProgramEnrollment[];
  overrides: EnrollmentBlockOverride[];
  programLogs: ClientProgramLog[];
  nurses: NurseProfile[];
  appointments: Appointment[];
  qualificationFlows: QualificationFlow[];
  qualificationInvites: QualificationInvite[];
  messageThreads: MessageThread[];
  messages: ChatMessage[];
  threadReadStates: ThreadReadState[];
}

function mapNurseRow(row: Tables<'nurses'>): NurseProfile {
  return {
    id: row.id,
    authUserId: row.auth_user_id ?? undefined,
    fullName: row.full_name,
    credentials: row.credentials,
    specialty: row.specialty,
    serviceArea: row.service_area,
    rating: Number(row.rating),
    completedVisits: row.completed_visits,
    available: row.available,
    bio: row.bio,
  };
}

function mapProgramRow(row: Tables<'programs'>): ProgramTemplate {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    kind: row.kind as ProgramKind,
    category: row.category || 'Executive Longevity',
    status: (row.status as ProgramPublishStatus) || 'published',
    latestVersionId: row.latest_version_id ?? undefined,
    coverAccent: row.cover_accent || '#10281E',
    targetAudience: row.target_audience,
    durationWeeks: row.duration_weeks,
    summary: row.summary,
    highlights: row.highlights ?? [],
    includesNurseSupport: row.includes_nurse_support,
    requiresQualification: Boolean(row.requires_qualification),
    qualificationFlowId: row.qualification_flow_id ?? undefined,
    peptides: Array.isArray(row.peptides)
      ? (row.peptides as unknown as ProgramPeptideBlueprint[])
      : [],
    products: Array.isArray(row.products) ? (row.products as unknown as ProgramProduct[]) : [],
    assignedClientId: row.assigned_client_id ?? undefined,
  };
}

function mapTabRow(row: Tables<'program_tabs'>): ProgramTab {
  return {
    id: row.id,
    programVersionId: row.program_version_id,
    title: row.title,
    subtitle: row.subtitle || undefined,
    layout: row.layout as ProgramTabLayout,
    sortOrder: row.sort_order,
  };
}

function mapPhaseRow(row: Tables<'program_phases'>): ProgramPhase {
  return {
    id: row.id,
    programVersionId: row.program_version_id,
    phaseIndex: row.phase_index,
    title: row.title,
    goal: row.goal,
    startDay: row.start_day,
    endDay: row.end_day,
  };
}

function mapBlockRow(row: Tables<'program_blocks'>): ProgramBlock {
  return {
    id: row.id,
    programVersionId: row.program_version_id,
    phaseId: row.phase_id ?? undefined,
    tabId: row.tab_id ?? undefined,
    blockType: row.block_type as ProgramBlockType,
    pillar: row.pillar as ProgramPillar,
    authority: row.authority as BlockAuthority,
    title: row.title,
    subtitle: row.subtitle,
    sortOrder: row.sort_order,
    schedule: row.schedule as unknown as BlockScheduleRule,
    payload: row.payload as unknown as ProgramBlock['payload'],
    isRequired: row.is_required,
  } as ProgramBlock;
}

function mapEnrollmentRow(row: Tables<'program_enrollments'>): ProgramEnrollment {
  return {
    id: row.id,
    clientId: row.client_id,
    programId: row.program_id,
    programVersionId: row.program_version_id,
    status: row.status as EnrollmentStatus,
    startDate: row.start_date,
    timezone: row.timezone,
    pausedAt: row.paused_at ?? undefined,
    pausedDaysTotal: row.paused_days_total,
    assignedBy: row.assigned_by as 'provider' | 'self',
    clinicianNotes: row.clinician_notes,
  };
}

function mapOverrideRow(row: Tables<'enrollment_block_overrides'>): EnrollmentBlockOverride {
  return {
    id: row.id,
    enrollmentId: row.enrollment_id,
    blockId: row.block_id,
    action: row.action as OverrideAction,
    overrideTitle: row.override_title ?? undefined,
    overrideSchedule: (row.override_schedule as unknown as Partial<BlockScheduleRule>) ?? undefined,
    overridePayload: (row.override_payload as unknown as Record<string, unknown>) ?? undefined,
    reason: row.reason,
    createdBy: row.created_by as LogActor,
  };
}

function mapLogRow(row: Tables<'client_program_logs'>): ClientProgramLog {
  return {
    id: row.id,
    clientId: row.client_id,
    enrollmentId: row.enrollment_id,
    blockId: row.block_id,
    blockType: row.block_type as ProgramBlockType,
    pillar: row.pillar as ProgramPillar,
    logDate: row.log_date,
    programDay: row.program_day,
    status: row.status as LogStatus,
    metricValue: row.metric_value !== null ? Number(row.metric_value) : undefined,
    entry: (row.entry as unknown as ProgramLogEntry) ?? {},
    loggedBy: row.logged_by as LogActor,
    loggedAt: row.logged_at,
  };
}

function mapPeptideRow(row: Tables<'client_peptides'>): PeptideItem {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    dosage: row.dosage,
    frequency: row.frequency,
    timing: row.timing,
    route: row.route as AdministrationRoute,
    administeredBy: row.administered_by as 'self' | 'nurse',
    status: row.status as 'active' | 'paused',
    vialRemainingPct: row.vial_remaining_pct,
    instructions: row.instructions,
    takenToday: row.taken_today,
    lastTakenAt: row.last_taken_at ?? undefined,
  };
}

function mapStepRow(row: Tables<'client_onboarding_steps'>): ClientOnboardingStep {
  return {
    id: row.step_key,
    title: row.title,
    description: row.description,
    completed: row.completed,
  };
}

function mapAppointmentRow(row: Tables<'appointments'>): Appointment {
  return {
    id: row.id,
    clientId: row.client_id,
    clientName: row.client_name,
    type: row.type as AppointmentType,
    title: row.title,
    dateLabel: row.date_label,
    timeSlot: row.time_slot,
    locationOrLink: row.location_or_link,
    nurseId: row.nurse_id ?? undefined,
    nurseName: row.nurse_name ?? undefined,
    peptideName: row.peptide_name ?? undefined,
    dosage: row.dosage ?? undefined,
    status: row.status as AppointmentStatus,
    notes: row.notes ?? undefined,
    clinicalVisitNote: row.clinical_visit_note ?? undefined,
    enrollmentId: row.enrollment_id ?? undefined,
    milestoneBlockId: row.milestone_block_id ?? undefined,
  };
}

function buildIntakePayload(client: ClientProfile): NonNullable<Json> {
  const base: Record<string, unknown> = client.intake.structuredQualification
    ? { ...client.intake.structuredQualification }
    : {};
  if (
    client.intake.programQualifications &&
    Object.keys(client.intake.programQualifications).length > 0
  ) {
    base.programQualifications = client.intake.programQualifications;
  }
  return base as unknown as NonNullable<Json>;
}

function toClientInsert(client: ClientProfile): TablesInsert<'clients'> {
  return {
    id: client.id,
    auth_user_id: client.authUserId ?? null,
    full_name: client.fullName,
    email: client.email,
    phone: client.phone,
    location: client.location,
    occupation: client.occupation,
    status: client.status,
    invite_code: client.intake.inviteCode,
    primary_goals: client.intake.primaryGoals,
    schedule_style: client.intake.scheduleStyle,
    allergies: client.intake.allergies,
    current_medications: client.intake.currentMedications,
    prefer_home_nurse: client.intake.preferHomeNurse,
    intake_notes: client.intake.notes,
    intake_payload: buildIntakePayload(client),
    intake_submitted_at: client.intake.submittedAt,
    provider_note: client.providerNote,
    joined_at: client.joinedAt,
  };
}

function toPeptideInsert(clientId: string, peptide: PeptideItem): TablesInsert<'client_peptides'> {
  return {
    id: peptide.id,
    client_id: clientId,
    name: peptide.name,
    category: peptide.category,
    dosage: peptide.dosage,
    frequency: peptide.frequency,
    timing: peptide.timing,
    route: peptide.route,
    administered_by: peptide.administeredBy,
    status: peptide.status,
    vial_remaining_pct: peptide.vialRemainingPct,
    instructions: peptide.instructions,
    taken_today: peptide.takenToday,
    last_taken_at: peptide.lastTakenAt ?? null,
  };
}

function toProgramInsert(
  program: ProgramTemplate,
  includeLatestVersion = false,
): TablesInsert<'programs'> {
  return {
    id: program.id,
    title: program.title,
    subtitle: program.subtitle,
    kind: program.kind,
    category: program.category,
    status: program.status,
    latest_version_id: includeLatestVersion ? (program.latestVersionId ?? null) : null,
    cover_accent: program.coverAccent,
    target_audience: program.targetAudience,
    duration_weeks: program.durationWeeks,
    summary: program.summary,
    highlights: program.highlights,
    includes_nurse_support: program.includesNurseSupport,
    requires_qualification: Boolean(program.requiresQualification),
    qualification_flow_id: program.qualificationFlowId ?? null,
    peptides: program.peptides as unknown as NonNullable<Json>,
    products: program.products as unknown as NonNullable<Json>,
    assigned_client_id: program.assignedClientId ?? null,
  };
}

function toVersionInsert(version: ProgramVersion): TablesInsert<'program_versions'> {
  return {
    id: version.id,
    program_id: version.programId,
    version_number: version.versionNumber,
    status: version.status,
    duration_days: version.durationDays,
    changelog: version.changelog,
    published_at: version.publishedAt ?? null,
  };
}

function toTabInsert(tab: ProgramTab): TablesInsert<'program_tabs'> {
  return {
    id: tab.id,
    program_version_id: tab.programVersionId,
    title: tab.title,
    subtitle: tab.subtitle ?? '',
    layout: tab.layout,
    sort_order: tab.sortOrder,
  };
}

function toPhaseInsert(phase: ProgramPhase): TablesInsert<'program_phases'> {
  return {
    id: phase.id,
    program_version_id: phase.programVersionId,
    phase_index: phase.phaseIndex,
    title: phase.title,
    goal: phase.goal,
    start_day: phase.startDay,
    end_day: phase.endDay,
  };
}

function toBlockInsert(block: ProgramBlock): TablesInsert<'program_blocks'> {
  return {
    id: block.id,
    program_version_id: block.programVersionId,
    phase_id: block.phaseId ?? null,
    tab_id: block.tabId ?? null,
    block_type: block.blockType,
    pillar: block.pillar,
    authority: block.authority,
    title: block.title,
    subtitle: block.subtitle,
    sort_order: block.sortOrder,
    schedule: block.schedule as unknown as NonNullable<Json>,
    payload: block.payload as unknown as NonNullable<Json>,
    is_required: block.isRequired,
  };
}

function toEnrollmentInsert(enrollment: ProgramEnrollment): TablesInsert<'program_enrollments'> {
  return {
    id: enrollment.id,
    client_id: enrollment.clientId,
    program_id: enrollment.programId,
    program_version_id: enrollment.programVersionId,
    status: enrollment.status,
    start_date: enrollment.startDate,
    timezone: enrollment.timezone,
    paused_at: enrollment.pausedAt ?? null,
    paused_days_total: enrollment.pausedDaysTotal,
    assigned_by: enrollment.assignedBy,
    clinician_notes: enrollment.clinicianNotes,
  };
}

function toOverrideInsert(
  override: EnrollmentBlockOverride,
): TablesInsert<'enrollment_block_overrides'> {
  return {
    id: override.id,
    enrollment_id: override.enrollmentId,
    block_id: override.blockId,
    action: override.action,
    override_title: override.overrideTitle ?? null,
    override_schedule: (override.overrideSchedule as unknown as Json) ?? null,
    override_payload: (override.overridePayload as unknown as Json) ?? null,
    reason: override.reason,
    created_by: override.createdBy,
  };
}

function toLogInsert(log: ClientProgramLog): TablesInsert<'client_program_logs'> {
  return {
    id: log.id,
    client_id: log.clientId,
    enrollment_id: log.enrollmentId,
    block_id: log.blockId,
    block_type: log.blockType,
    pillar: log.pillar,
    log_date: log.logDate,
    program_day: log.programDay,
    status: log.status,
    metric_value: log.metricValue ?? null,
    entry: log.entry as unknown as NonNullable<Json>,
    logged_by: log.loggedBy,
    logged_at: log.loggedAt,
  };
}

function toNurseInsert(nurse: NurseProfile): TablesInsert<'nurses'> {
  return {
    id: nurse.id,
    full_name: nurse.fullName,
    credentials: nurse.credentials,
    specialty: nurse.specialty,
    service_area: nurse.serviceArea,
    rating: nurse.rating,
    completed_visits: nurse.completedVisits,
    available: nurse.available,
    bio: nurse.bio,
  };
}

function toAppointmentInsert(appointment: Appointment): TablesInsert<'appointments'> {
  return {
    id: appointment.id,
    client_id: appointment.clientId,
    client_name: appointment.clientName,
    type: appointment.type,
    title: appointment.title,
    date_label: appointment.dateLabel,
    time_slot: appointment.timeSlot,
    location_or_link: appointment.locationOrLink,
    nurse_id: appointment.nurseId ?? null,
    nurse_name: appointment.nurseName ?? null,
    peptide_name: appointment.peptideName ?? null,
    dosage: appointment.dosage ?? null,
    status: appointment.status,
    notes: appointment.notes ?? null,
    clinical_visit_note: appointment.clinicalVisitNote ?? null,
    enrollment_id: appointment.enrollmentId ?? null,
    milestone_block_id: appointment.milestoneBlockId ?? null,
  };
}

function mapMessageThreadRow(row: Tables<'message_threads'>): MessageThread {
  return {
    id: row.id,
    threadKind: row.thread_kind as MessageThreadKind,
    clientId: row.client_id,
    nurseId: row.nurse_id ?? undefined,
    appointmentId: row.appointment_id ?? undefined,
    subject: row.subject,
    lastMessageAt: row.last_message_at ?? undefined,
    lastMessagePreview: row.last_message_preview,
    lastSenderRole: (row.last_sender_role as MessageParticipantRole | null) ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMessageRow(row: Tables<'messages'>): ChatMessage {
  return {
    id: row.id,
    threadId: row.thread_id,
    senderRole: row.sender_role as MessageParticipantRole,
    senderId: row.sender_id,
    senderName: row.sender_name,
    body: row.body,
    appointmentId: row.appointment_id ?? undefined,
    clientMessageId: row.client_message_id,
    createdAt: row.created_at,
  };
}

function mapThreadReadStateRow(row: Tables<'thread_read_states'>): ThreadReadState {
  return {
    threadId: row.thread_id,
    readerRole: row.reader_role as MessageParticipantRole,
    readerId: row.reader_id,
    lastReadAt: row.last_read_at,
  };
}

function toMessageThreadInsert(thread: MessageThread): TablesInsert<'message_threads'> {
  return {
    id: thread.id,
    thread_kind: thread.threadKind,
    client_id: thread.clientId,
    nurse_id: thread.nurseId ?? null,
    appointment_id: thread.appointmentId ?? null,
    subject: thread.subject,
    last_message_at: thread.lastMessageAt ?? null,
    last_message_preview: thread.lastMessagePreview,
    last_sender_role: thread.lastSenderRole ?? null,
    created_at: thread.createdAt,
    updated_at: thread.updatedAt,
  };
}

function toMessageInsert(message: ChatMessage): TablesInsert<'messages'> {
  return {
    id: message.id,
    thread_id: message.threadId,
    sender_role: message.senderRole,
    sender_id: message.senderId,
    sender_name: message.senderName,
    body: message.body,
    appointment_id: message.appointmentId ?? null,
    client_message_id: message.clientMessageId,
    created_at: message.createdAt,
  };
}

function toThreadReadStateInsert(readState: ThreadReadState): TablesInsert<'thread_read_states'> {
  return {
    thread_id: readState.threadId,
    reader_role: readState.readerRole,
    reader_id: readState.readerId,
    last_read_at: readState.lastReadAt,
  };
}

function isMissingTableError(error: { code?: string } | null | undefined): boolean {
  return Boolean(error && (error.code === '42P01' || error.code === 'PGRST205'));
}

interface QualificationFlowConfigJson {
  heroEyebrow?: string;
  heroHeadline?: string;
  heroBody?: string;
  heroBadges?: string[];
  disqualificationHeadline?: string;
  disqualificationMessage?: string;
  completionHeadline?: string;
  completionBody?: string;
}

function mapQualificationFlowRow(row: Tables<'qualification_flows'>): QualificationFlow {
  const cfg =
    row.config && typeof row.config === 'object' && !Array.isArray(row.config)
      ? (row.config as unknown as QualificationFlowConfigJson)
      : {};
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    category: row.category as QualificationCategory,
    status: row.status as QualificationFlowStatus,
    estimatedMinutes: row.estimated_minutes,
    accentColor: row.accent_color || '#10281E',
    heroEyebrow: cfg.heroEyebrow || 'PRIVATE CLINICAL ASSESSMENT',
    heroHeadline: cfg.heroHeadline || row.title,
    heroBody: cfg.heroBody || row.subtitle,
    heroBadges: Array.isArray(cfg.heroBadges) ? cfg.heroBadges : ['~3 min assessment', 'Clinician-reviewed'],
    linkedProgramIds: row.linked_program_ids ?? [],
    linkedMedications: row.linked_medications ?? [],
    defaultRecommendedProgramId: row.default_recommended_program_id ?? undefined,
    disqualificationHeadline:
      cfg.disqualificationHeadline || 'Safety first — a live consult is required',
    disqualificationMessage:
      cfg.disqualificationMessage ||
      'Sir Larry will personally review your clinical answers and recommend a safe path forward.',
    completionHeadline: cfg.completionHeadline || 'You’re pre-qualified for clinician review',
    completionBody:
      cfg.completionBody ||
      'Sir Larry’s medical team has received your file and will unlock your personalized protocol shortly.',
    steps: Array.isArray(row.steps) ? (row.steps as unknown as QualificationStep[]) : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toQualificationFlowInsert(flow: QualificationFlow): TablesInsert<'qualification_flows'> {
  const config: QualificationFlowConfigJson = {
    heroEyebrow: flow.heroEyebrow,
    heroHeadline: flow.heroHeadline,
    heroBody: flow.heroBody,
    heroBadges: flow.heroBadges,
    disqualificationHeadline: flow.disqualificationHeadline,
    disqualificationMessage: flow.disqualificationMessage,
    completionHeadline: flow.completionHeadline,
    completionBody: flow.completionBody,
  };
  return {
    id: flow.id,
    slug: flow.slug,
    title: flow.title,
    subtitle: flow.subtitle,
    category: flow.category,
    status: flow.status,
    estimated_minutes: flow.estimatedMinutes,
    accent_color: flow.accentColor,
    config: config as unknown as NonNullable<Json>,
    steps: flow.steps as unknown as NonNullable<Json>,
    linked_program_ids: flow.linkedProgramIds,
    linked_medications: flow.linkedMedications,
    default_recommended_program_id: flow.defaultRecommendedProgramId ?? null,
  };
}

function mapQualificationInviteRow(row: Tables<'qualification_invites'>): QualificationInvite {
  return {
    id: row.id,
    token: row.token,
    flowId: row.flow_id,
    programId: row.program_id ?? undefined,
    recipientName: row.recipient_name ?? undefined,
    recipientEmail: row.recipient_email ?? undefined,
    recipientPhone: row.recipient_phone ?? undefined,
    personalNote: row.personal_note ?? undefined,
    status: row.status as QualificationInviteStatus,
    clientId: row.client_id ?? undefined,
    createdAt: row.created_at,
    completedAt: row.completed_at ?? undefined,
  };
}

function toQualificationInviteInsert(
  invite: QualificationInvite,
): TablesInsert<'qualification_invites'> {
  return {
    id: invite.id,
    token: invite.token,
    flow_id: invite.flowId,
    program_id: invite.programId ?? null,
    recipient_name: invite.recipientName ?? null,
    recipient_email: invite.recipientEmail ?? null,
    recipient_phone: invite.recipientPhone ?? null,
    personal_note: invite.personalNote ?? null,
    status: invite.status,
    client_id: invite.clientId ?? null,
    completed_at: invite.completedAt ?? null,
  };
}

export const SupabaseRepository = {
  isEnabled(): boolean {
    return isSupabaseConfigured;
  },

  async fetchWorkspace(): Promise<RemoteWorkspaceData> {
    const [
      clientsRes,
      stepsRes,
      peptidesRes,
      clientProgramsRes,
      programsRes,
      versionsRes,
      tabsRes,
      phasesRes,
      blocksRes,
      enrollmentsRes,
      overridesRes,
      logsRes,
      nursesRes,
      appointmentsRes,
      qualFlowsRes,
      qualInvitesRes,
      threadsRes,
      messagesRes,
      readStatesRes,
    ] = await Promise.all([
      supabase.from('clients').select('*').order('created_at', { ascending: false }),
      supabase.from('client_onboarding_steps').select('*').order('sort_order', { ascending: true }),
      supabase.from('client_peptides').select('*').order('created_at', { ascending: true }),
      supabase.from('client_programs').select('*').order('assigned_at', { ascending: true }),
      supabase.from('programs').select('*').order('created_at', { ascending: false }),
      supabase.from('program_versions').select('*').order('version_number', { ascending: true }),
      supabase.from('program_tabs').select('*').order('sort_order', { ascending: true }),
      supabase.from('program_phases').select('*').order('phase_index', { ascending: true }),
      supabase.from('program_blocks').select('*').order('sort_order', { ascending: true }),
      supabase.from('program_enrollments').select('*').order('created_at', { ascending: true }),
      supabase.from('enrollment_block_overrides').select('*').order('created_at', { ascending: true }),
      supabase.from('client_program_logs').select('*').order('logged_at', { ascending: true }),
      supabase.from('nurses').select('*').order('created_at', { ascending: false }),
      supabase.from('appointments').select('*').order('created_at', { ascending: false }),
      supabase.from('qualification_flows').select('*').order('created_at', { ascending: false }),
      supabase.from('qualification_invites').select('*').order('created_at', { ascending: false }),
      supabase.from('message_threads').select('*').order('last_message_at', { ascending: false }),
      supabase.from('messages').select('*').order('created_at', { ascending: true }),
      supabase.from('thread_read_states').select('*'),
    ]);

    const tabsTableMissing =
      tabsRes.error &&
      (tabsRes.error.code === '42P01' || tabsRes.error.code === 'PGRST205');
    const qualTablesMissing =
      (qualFlowsRes.error &&
        (qualFlowsRes.error.code === '42P01' || qualFlowsRes.error.code === 'PGRST205')) ||
      (qualInvitesRes.error &&
        (qualInvitesRes.error.code === '42P01' || qualInvitesRes.error.code === 'PGRST205'));
    const messagingTablesMissing =
      isMissingTableError(threadsRes.error) ||
      isMissingTableError(messagesRes.error) ||
      isMissingTableError(readStatesRes.error);

    const firstError =
      clientsRes.error ??
      stepsRes.error ??
      peptidesRes.error ??
      clientProgramsRes.error ??
      programsRes.error ??
      versionsRes.error ??
      (tabsTableMissing ? null : tabsRes.error) ??
      phasesRes.error ??
      blocksRes.error ??
      enrollmentsRes.error ??
      overridesRes.error ??
      logsRes.error ??
      nursesRes.error ??
      appointmentsRes.error ??
      (qualTablesMissing ? null : qualFlowsRes.error) ??
      (qualTablesMissing ? null : qualInvitesRes.error) ??
      (messagingTablesMissing ? null : threadsRes.error) ??
      (messagingTablesMissing ? null : messagesRes.error) ??
      (messagingTablesMissing ? null : readStatesRes.error);

    if (firstError) {
      throw firstError;
    }

    const stepsByClient = new Map<string, ClientOnboardingStep[]>();
    for (const row of stepsRes.data ?? []) {
      const list = stepsByClient.get(row.client_id) ?? [];
      list.push(mapStepRow(row));
      stepsByClient.set(row.client_id, list);
    }

    const peptidesByClient = new Map<string, PeptideItem[]>();
    for (const row of peptidesRes.data ?? []) {
      const list = peptidesByClient.get(row.client_id) ?? [];
      list.push(mapPeptideRow(row));
      peptidesByClient.set(row.client_id, list);
    }

    const enrollments = (enrollmentsRes.data ?? []).map(mapEnrollmentRow);
    const programIdsByClient = new Map<string, string[]>();
    for (const row of clientProgramsRes.data ?? []) {
      const list = programIdsByClient.get(row.client_id) ?? [];
      if (!list.includes(row.program_id)) {
        list.push(row.program_id);
      }
      programIdsByClient.set(row.client_id, list);
    }
    for (const enr of enrollments) {
      if (enr.status === 'active') {
        const list = programIdsByClient.get(enr.clientId) ?? [];
        if (!list.includes(enr.programId)) {
          list.push(enr.programId);
        }
        programIdsByClient.set(enr.clientId, list);
      }
    }

    const tabsByVersion = new Map<string, ProgramTab[]>();
    if (!tabsTableMissing) {
      for (const row of tabsRes.data ?? []) {
        const list = tabsByVersion.get(row.program_version_id) ?? [];
        list.push(mapTabRow(row));
        tabsByVersion.set(row.program_version_id, list);
      }
    }

    const phasesByVersion = new Map<string, ProgramPhase[]>();
    for (const row of phasesRes.data ?? []) {
      const list = phasesByVersion.get(row.program_version_id) ?? [];
      list.push(mapPhaseRow(row));
      phasesByVersion.set(row.program_version_id, list);
    }

    const blocksByVersion = new Map<string, ProgramBlock[]>();
    for (const row of blocksRes.data ?? []) {
      const list = blocksByVersion.get(row.program_version_id) ?? [];
      list.push(mapBlockRow(row));
      blocksByVersion.set(row.program_version_id, list);
    }

    const programVersions: ProgramVersion[] = (versionsRes.data ?? []).map((row) => ({
      id: row.id,
      programId: row.program_id,
      versionNumber: row.version_number,
      status: row.status as ProgramPublishStatus,
      durationDays: row.duration_days,
      changelog: row.changelog,
      publishedAt: row.published_at ?? undefined,
      tabs: tabsByVersion.get(row.id) ?? [],
      phases: phasesByVersion.get(row.id) ?? [],
      blocks: blocksByVersion.get(row.id) ?? [],
    }));

    const clients: ClientProfile[] = (clientsRes.data ?? []).map((row) => ({
      id: row.id,
      authUserId: row.auth_user_id ?? undefined,
      fullName: row.full_name,
      email: row.email,
      phone: row.phone,
      location: row.location,
      occupation: row.occupation,
      status: row.status as QualificationStatus,
      intake: {
        inviteCode: row.invite_code,
        primaryGoals: row.primary_goals ?? [],
        scheduleStyle: row.schedule_style,
        allergies: row.allergies,
        currentMedications: row.current_medications,
        preferHomeNurse: row.prefer_home_nurse,
        notes: row.intake_notes,
        submittedAt: row.intake_submitted_at,
        structuredQualification:
          row.intake_payload &&
          typeof row.intake_payload === 'object' &&
          !Array.isArray(row.intake_payload) &&
          'flowId' in row.intake_payload
            ? (row.intake_payload as unknown as StructuredQualificationResult)
            : undefined,
        programQualifications:
          row.intake_payload &&
          typeof row.intake_payload === 'object' &&
          !Array.isArray(row.intake_payload) &&
          'programQualifications' in row.intake_payload &&
          row.intake_payload.programQualifications &&
          typeof row.intake_payload.programQualifications === 'object'
            ? (row.intake_payload.programQualifications as unknown as Record<
                string,
                ProgramQualificationSubmission
              >)
            : undefined,
      },
      onboardingSteps: stepsByClient.get(row.id) ?? [],
      activePeptides: peptidesByClient.get(row.id) ?? [],
      assignedProgramIds: programIdsByClient.get(row.id) ?? [],
      providerNote: row.provider_note,
      joinedAt: row.joined_at,
    }));

    return {
      clients,
      programs: (programsRes.data ?? []).map(mapProgramRow),
      programVersions,
      enrollments,
      overrides: (overridesRes.data ?? []).map(mapOverrideRow),
      programLogs: (logsRes.data ?? []).map(mapLogRow),
      nurses: (nursesRes.data ?? []).map(mapNurseRow),
      appointments: (appointmentsRes.data ?? []).map(mapAppointmentRow),
      qualificationFlows: qualTablesMissing
        ? []
        : (qualFlowsRes.data ?? []).map(mapQualificationFlowRow),
      qualificationInvites: qualTablesMissing
        ? []
        : (qualInvitesRes.data ?? []).map(mapQualificationInviteRow),
      messageThreads: messagingTablesMissing
        ? []
        : (threadsRes.data ?? []).map(mapMessageThreadRow),
      messages: messagingTablesMissing
        ? []
        : (messagesRes.data ?? []).map(mapMessageRow),
      threadReadStates: messagingTablesMissing
        ? []
        : (readStatesRes.data ?? []).map(mapThreadReadStateRow),
    };
  },

  async saveProgramVersionGraph(params: {
    program: ProgramTemplate;
    version: ProgramVersion;
    setAsLatest?: boolean;
  }): Promise<void> {
    if (!isSupabaseConfigured) return;

    const { error: progErr } = await supabase
      .from('programs')
      .upsert(toProgramInsert(params.program, false), { onConflict: 'id' });
    if (progErr) throw progErr;

    const { error: verErr } = await supabase
      .from('program_versions')
      .upsert(toVersionInsert(params.version), { onConflict: 'id' });
    if (verErr) throw verErr;

    // Replace tabs, phases & blocks for this version atomically via upsert + draft stale cleanup
    const versionTabs = params.version.tabs ?? [];
    const existingTabIds = versionTabs.map((t) => t.id);
    if (versionTabs.length > 0) {
      const { error: tabErr } = await supabase
        .from('program_tabs')
        .upsert(versionTabs.map(toTabInsert), { onConflict: 'id' });
      if (tabErr && tabErr.code !== '42P01' && tabErr.code !== 'PGRST205') throw tabErr;
    }

    const existingPhaseIds = params.version.phases.map((p) => p.id);
    if (params.version.phases.length > 0) {
      const { error: phaseErr } = await supabase
        .from('program_phases')
        .upsert(params.version.phases.map(toPhaseInsert), { onConflict: 'id' });
      if (phaseErr) throw phaseErr;
    }

    const existingBlockIds = params.version.blocks.map((b) => b.id);
    if (params.version.blocks.length > 0) {
      const { error: blockErr } = await supabase
        .from('program_blocks')
        .upsert(params.version.blocks.map(toBlockInsert), { onConflict: 'id' });
      if (blockErr) throw blockErr;
    }

    // Clean up removed blocks/phases/tabs from this draft version only
    if (params.version.status === 'draft') {
      const { data: dbBlocks } = await supabase
        .from('program_blocks')
        .select('id')
        .eq('program_version_id', params.version.id);
      const staleBlockIds = (dbBlocks ?? [])
        .map((r) => r.id)
        .filter((id) => !existingBlockIds.includes(id));
      if (staleBlockIds.length > 0) {
        await supabase.from('program_blocks').delete().in('id', staleBlockIds);
      }

      const { data: dbPhases } = await supabase
        .from('program_phases')
        .select('id')
        .eq('program_version_id', params.version.id);
      const stalePhaseIds = (dbPhases ?? [])
        .map((r) => r.id)
        .filter((id) => !existingPhaseIds.includes(id));
      if (stalePhaseIds.length > 0) {
        await supabase.from('program_phases').delete().in('id', stalePhaseIds);
      }

      const { data: dbTabs, error: dbTabsErr } = await supabase
        .from('program_tabs')
        .select('id')
        .eq('program_version_id', params.version.id);
      if (!dbTabsErr) {
        const staleTabIds = (dbTabs ?? [])
          .map((r) => r.id)
          .filter((id) => !existingTabIds.includes(id));
        if (staleTabIds.length > 0) {
          await supabase.from('program_tabs').delete().in('id', staleTabIds);
        }
      }
    }

    if (params.setAsLatest && params.program.latestVersionId) {
      const { error: latestErr } = await supabase
        .from('programs')
        .update({
          latest_version_id: params.program.latestVersionId,
          status: params.program.status,
          peptides: params.program.peptides as unknown as NonNullable<Json>,
          duration_weeks: params.program.durationWeeks,
        })
        .eq('id', params.program.id);
      if (latestErr) throw latestErr;
    }
  },

  async createEnrollment(params: {
    enrollment: ProgramEnrollment;
    addedPeptides: PeptideItem[];
  }): Promise<void> {
    if (!isSupabaseConfigured) return;

    const { error: enrErr } = await supabase
      .from('program_enrollments')
      .upsert(toEnrollmentInsert(params.enrollment), { onConflict: 'id' });
    if (enrErr) throw enrErr;

    const { error: cpErr } = await supabase.from('client_programs').upsert(
      {
        client_id: params.enrollment.clientId,
        program_id: params.enrollment.programId,
      },
      { onConflict: 'client_id,program_id' },
    );
    if (cpErr) throw cpErr;

    if (params.addedPeptides.length > 0) {
      const { error: pepErr } = await supabase
        .from('client_peptides')
        .insert(params.addedPeptides.map((p) => toPeptideInsert(params.enrollment.clientId, p)));
      if (pepErr) throw pepErr;
    }
  },

  async archiveEnrollment(clientId: string, programId: string): Promise<void> {
    if (!isSupabaseConfigured) return;

    const [enrRes, cpRes] = await Promise.all([
      supabase
        .from('program_enrollments')
        .update({ status: 'archived' })
        .eq('client_id', clientId)
        .eq('program_id', programId)
        .eq('status', 'active'),
      supabase
        .from('client_programs')
        .delete()
        .eq('client_id', clientId)
        .eq('program_id', programId),
    ]);
    if (enrRes.error) throw enrRes.error;
    if (cpRes.error) throw cpRes.error;
  },

  async upsertEnrollmentOverride(override: EnrollmentBlockOverride): Promise<void> {
    if (!isSupabaseConfigured) return;

    const { error } = await supabase
      .from('enrollment_block_overrides')
      .upsert(toOverrideInsert(override), { onConflict: 'enrollment_id,block_id' });
    if (error) throw error;
  },

  async deleteEnrollmentOverride(overrideId: string): Promise<void> {
    if (!isSupabaseConfigured) return;

    const { error } = await supabase
      .from('enrollment_block_overrides')
      .delete()
      .eq('id', overrideId);
    if (error) throw error;
  },

  async appendProgramLog(params: {
    log: ClientProgramLog;
    peptideSync?: {
      peptideId: string;
      takenToday: boolean;
      lastTakenAt?: string;
      vialRemainingPct: number;
    };
  }): Promise<void> {
    if (!isSupabaseConfigured) return;

    const { error: logErr } = await supabase
      .from('client_program_logs')
      .insert(toLogInsert(params.log));
    if (logErr) throw logErr;

    if (params.peptideSync) {
      await SupabaseRepository.updatePeptideDose(params.peptideSync);
    }
  },

  async createClientWithSteps(client: ClientProfile): Promise<void> {
    if (!isSupabaseConfigured) return;

    const { error: clientError } = await supabase.from('clients').insert(toClientInsert(client));
    if (clientError) throw clientError;

    if (client.onboardingSteps.length > 0) {
      const stepRows: TablesInsert<'client_onboarding_steps'>[] = client.onboardingSteps.map(
        (step, idx) => ({
          client_id: client.id,
          step_key: step.id,
          title: step.title,
          description: step.description,
          completed: step.completed,
          sort_order: idx + 1,
        }),
      );
      const { error: stepsError } = await supabase.from('client_onboarding_steps').insert(stepRows);
      if (stepsError) throw stepsError;
    }
  },

  async approveClient(params: {
    clientId: string;
    status: QualificationStatus;
    providerNote: string;
    attachedProgramId?: string;
    enrollment?: ProgramEnrollment;
    addedPeptides: PeptideItem[];
  }): Promise<void> {
    if (!isSupabaseConfigured) return;

    const { error: updateError } = await supabase
      .from('clients')
      .update({
        status: params.status,
        provider_note: params.providerNote,
      })
      .eq('id', params.clientId);
    if (updateError) throw updateError;

    if (params.enrollment) {
      await SupabaseRepository.createEnrollment({
        enrollment: params.enrollment,
        addedPeptides: params.addedPeptides,
      });
    } else if (params.attachedProgramId) {
      await SupabaseRepository.assignProgram({
        clientId: params.clientId,
        programId: params.attachedProgramId,
        addedPeptides: params.addedPeptides,
      });
    }
  },

  async updateOnboardingStep(params: {
    clientId: string;
    stepKey: string;
    completed: boolean;
    nextClientStatus: QualificationStatus;
  }): Promise<void> {
    if (!isSupabaseConfigured) return;

    const [stepRes, clientRes] = await Promise.all([
      supabase
        .from('client_onboarding_steps')
        .update({ completed: params.completed })
        .eq('client_id', params.clientId)
        .eq('step_key', params.stepKey),
      supabase
        .from('clients')
        .update({ status: params.nextClientStatus })
        .eq('id', params.clientId),
    ]);

    if (stepRes.error) throw stepRes.error;
    if (clientRes.error) throw clientRes.error;
  },

  async updatePeptideDose(params: {
    peptideId: string;
    takenToday: boolean;
    lastTakenAt?: string;
    vialRemainingPct: number;
  }): Promise<void> {
    if (!isSupabaseConfigured) return;

    const { error } = await supabase
      .from('client_peptides')
      .update({
        taken_today: params.takenToday,
        last_taken_at: params.lastTakenAt ?? null,
        vial_remaining_pct: params.vialRemainingPct,
      })
      .eq('id', params.peptideId);
    if (error) throw error;
  },

  async assignProgram(params: {
    clientId: string;
    programId: string;
    addedPeptides: PeptideItem[];
  }): Promise<void> {
    if (!isSupabaseConfigured) return;

    const { error: cpError } = await supabase.from('client_programs').upsert(
      {
        client_id: params.clientId,
        program_id: params.programId,
      },
      { onConflict: 'client_id,program_id' },
    );
    if (cpError) throw cpError;

    if (params.addedPeptides.length > 0) {
      const { error: pepError } = await supabase
        .from('client_peptides')
        .insert(params.addedPeptides.map((p) => toPeptideInsert(params.clientId, p)));
      if (pepError) throw pepError;
    }
  },

  async createProgram(params: {
    program: ProgramTemplate;
    version?: ProgramVersion;
    enrollment?: ProgramEnrollment;
    addedPeptidesForAssignedClient: PeptideItem[];
  }): Promise<void> {
    if (!isSupabaseConfigured) return;

    if (params.version) {
      await SupabaseRepository.saveProgramVersionGraph({
        program: params.program,
        version: params.version,
        setAsLatest: params.version.status === 'published',
      });
    } else {
      const { error: progError } = await supabase
        .from('programs')
        .insert(toProgramInsert(params.program, false));
      if (progError) throw progError;
    }

    if (params.enrollment) {
      await SupabaseRepository.createEnrollment({
        enrollment: params.enrollment,
        addedPeptides: params.addedPeptidesForAssignedClient,
      });
    } else if (params.program.assignedClientId) {
      await SupabaseRepository.assignProgram({
        clientId: params.program.assignedClientId,
        programId: params.program.id,
        addedPeptides: params.addedPeptidesForAssignedClient,
      });
    }
  },

  async bookAppointment(params: {
    appointment: Appointment;
    nextClientStatus?: QualificationStatus;
  }): Promise<void> {
    if (!isSupabaseConfigured) return;

    const { error: apptError } = await supabase
      .from('appointments')
      .insert(toAppointmentInsert(params.appointment));
    if (apptError) throw apptError;

    const updates: PromiseLike<{ error: unknown }>[] = [
      supabase
        .from('client_onboarding_steps')
        .update({ completed: true })
        .eq('client_id', params.appointment.clientId)
        .eq('step_key', 'step-kickoff'),
    ];

    if (params.nextClientStatus) {
      updates.push(
        supabase
          .from('clients')
          .update({ status: params.nextClientStatus })
          .eq('id', params.appointment.clientId),
      );
    }

    const results = await Promise.all(updates);
    for (const res of results) {
      if (res.error) throw res.error;
    }
  },

  async updateAppointmentStatus(params: {
    appointmentId: string;
    status: AppointmentStatus;
    clinicalVisitNote?: string;
    nurseCompletedVisits?: { nurseId: string; completedVisits: number };
    updatedPeptide?: {
      peptideId: string;
      takenToday: boolean;
      lastTakenAt: string;
      vialRemainingPct: number;
    };
    appendedNurseLog?: ClientProgramLog;
  }): Promise<void> {
    if (!isSupabaseConfigured) return;

    const { error: apptError } = await supabase
      .from('appointments')
      .update({
        status: params.status,
        clinical_visit_note: params.clinicalVisitNote ?? null,
      })
      .eq('id', params.appointmentId);
    if (apptError) throw apptError;

    const sideEffects: PromiseLike<{ error: unknown }>[] = [];

    if (params.nurseCompletedVisits) {
      sideEffects.push(
        supabase
          .from('nurses')
          .update({ completed_visits: params.nurseCompletedVisits.completedVisits })
          .eq('id', params.nurseCompletedVisits.nurseId),
      );
    }

    if (params.updatedPeptide) {
      sideEffects.push(
        supabase
          .from('client_peptides')
          .update({
            taken_today: params.updatedPeptide.takenToday,
            last_taken_at: params.updatedPeptide.lastTakenAt,
            vial_remaining_pct: params.updatedPeptide.vialRemainingPct,
          })
          .eq('id', params.updatedPeptide.peptideId),
      );
    }

    if (params.appendedNurseLog) {
      sideEffects.push(
        supabase.from('client_program_logs').insert(toLogInsert(params.appendedNurseLog)),
      );
    }

    const results = await Promise.all(sideEffects);
    for (const res of results) {
      if (res.error) throw res.error;
    }
  },

  async addNurse(nurse: NurseProfile): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase.from('nurses').insert(toNurseInsert(nurse));
    if (error) throw error;
  },

  async toggleNurseAvailability(nurseId: string, available: boolean): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase.from('nurses').update({ available }).eq('id', nurseId);
    if (error) throw error;
  },

  async updateNurse(nurse: NurseProfile): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase
      .from('nurses')
      .update({
        full_name: nurse.fullName,
        credentials: nurse.credentials,
        specialty: nurse.specialty,
        service_area: nurse.serviceArea,
        available: nurse.available,
        bio: nurse.bio,
      })
      .eq('id', nurse.id);
    if (error) throw error;
  },

  async deleteNurse(nurseId: string): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase.from('nurses').delete().eq('id', nurseId);
    if (error) throw error;
  },

  async updateClient(client: ClientProfile): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase
      .from('clients')
      .update({
        auth_user_id: client.authUserId ?? undefined,
        full_name: client.fullName,
        email: client.email,
        phone: client.phone,
        location: client.location,
        occupation: client.occupation,
        status: client.status,
        invite_code: client.intake.inviteCode,
        provider_note: client.providerNote,
        primary_goals: client.intake.primaryGoals,
        schedule_style: client.intake.scheduleStyle,
        allergies: client.intake.allergies,
        current_medications: client.intake.currentMedications,
        prefer_home_nurse: client.intake.preferHomeNurse,
        intake_notes: client.intake.notes,
        intake_submitted_at: client.intake.submittedAt,
        intake_payload: buildIntakePayload(client),
      })
      .eq('id', client.id);
    if (error) throw error;
  },

  async deleteClient(clientId: string): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase.from('clients').delete().eq('id', clientId);
    if (error) throw error;
  },

  async completeAllOnboardingSteps(clientId: string): Promise<void> {
    if (!isSupabaseConfigured) return;
    const [stepsRes, clientRes] = await Promise.all([
      supabase
        .from('client_onboarding_steps')
        .update({ completed: true })
        .eq('client_id', clientId),
      supabase.from('clients').update({ status: 'active' }).eq('id', clientId),
    ]);
    if (stepsRes.error) throw stepsRes.error;
    if (clientRes.error) throw clientRes.error;
  },

  async addClientPeptide(clientId: string, peptide: PeptideItem): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase
      .from('client_peptides')
      .insert(toPeptideInsert(clientId, peptide));
    if (error) throw error;
  },

  async updateClientPeptide(peptide: PeptideItem): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase
      .from('client_peptides')
      .update({
        name: peptide.name,
        category: peptide.category,
        dosage: peptide.dosage,
        frequency: peptide.frequency,
        timing: peptide.timing,
        route: peptide.route,
        administered_by: peptide.administeredBy,
        status: peptide.status,
        vial_remaining_pct: peptide.vialRemainingPct,
        instructions: peptide.instructions,
        taken_today: peptide.takenToday,
        last_taken_at: peptide.lastTakenAt ?? null,
      })
      .eq('id', peptide.id);
    if (error) throw error;
  },

  async deleteClientPeptide(peptideId: string): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase.from('client_peptides').delete().eq('id', peptideId);
    if (error) throw error;
  },

  async unassignProgram(clientId: string, programId: string): Promise<void> {
    await SupabaseRepository.archiveEnrollment(clientId, programId);
  },

  async updateProgram(program: ProgramTemplate): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase
      .from('programs')
      .update({
        title: program.title,
        subtitle: program.subtitle,
        kind: program.kind,
        category: program.category,
        status: program.status,
        latest_version_id: program.latestVersionId ?? null,
        cover_accent: program.coverAccent,
        target_audience: program.targetAudience,
        duration_weeks: program.durationWeeks,
        summary: program.summary,
        highlights: program.highlights,
        includes_nurse_support: program.includesNurseSupport,
        requires_qualification: Boolean(program.requiresQualification),
        qualification_flow_id: program.qualificationFlowId ?? null,
        peptides: program.peptides as unknown as NonNullable<Json>,
        products: program.products as unknown as NonNullable<Json>,
        assigned_client_id: program.assignedClientId ?? null,
      })
      .eq('id', program.id);
    if (error) throw error;
  },

  async deleteProgram(programId: string): Promise<void> {
    if (!isSupabaseConfigured) return;
    await supabase.from('programs').update({ latest_version_id: null }).eq('id', programId);
    const { error } = await supabase.from('programs').delete().eq('id', programId);
    if (error) throw error;
  },

  async updateAppointment(appointment: Appointment): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase
      .from('appointments')
      .update({
        type: appointment.type,
        title: appointment.title,
        date_label: appointment.dateLabel,
        time_slot: appointment.timeSlot,
        location_or_link: appointment.locationOrLink,
        nurse_id: appointment.nurseId ?? null,
        nurse_name: appointment.nurseName ?? null,
        peptide_name: appointment.peptideName ?? null,
        dosage: appointment.dosage ?? null,
        status: appointment.status,
        notes: appointment.notes ?? null,
        clinical_visit_note: appointment.clinicalVisitNote ?? null,
        enrollment_id: appointment.enrollmentId ?? null,
        milestone_block_id: appointment.milestoneBlockId ?? null,
      })
      .eq('id', appointment.id);
    if (error) throw error;
  },

  async deleteAppointment(appointmentId: string): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase.from('appointments').delete().eq('id', appointmentId);
    if (error) throw error;
  },

  async upsertQualificationFlow(flow: QualificationFlow): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase
      .from('qualification_flows')
      .upsert(toQualificationFlowInsert(flow), { onConflict: 'id' });
    if (error && error.code !== '42P01' && error.code !== 'PGRST205') throw error;
  },

  async deleteQualificationFlow(flowId: string): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase.from('qualification_flows').delete().eq('id', flowId);
    if (error && error.code !== '42P01' && error.code !== 'PGRST205') throw error;
  },

  async upsertQualificationInvite(invite: QualificationInvite): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase
      .from('qualification_invites')
      .upsert(toQualificationInviteInsert(invite), { onConflict: 'id' });
    if (error && error.code !== '42P01' && error.code !== 'PGRST205') throw error;
  },

  async deleteQualificationInvite(inviteId: string): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase.from('qualification_invites').delete().eq('id', inviteId);
    if (error && error.code !== '42P01' && error.code !== 'PGRST205') throw error;
  },

  async resetDemoData(): Promise<void> {
    if (!isSupabaseConfigured) return;

    // Clear Program OS child tables first (respecting RESTRICT FKs)
    const osDeletes = [
      supabase.from('client_program_logs').delete().neq('id', ''),
      supabase.from('enrollment_block_overrides').delete().neq('id', ''),
      supabase.from('appointments').delete().neq('id', ''),
      supabase.from('program_enrollments').delete().neq('id', ''),
      supabase.from('programs').update({ latest_version_id: null }).neq('id', ''),
      supabase.from('program_blocks').delete().neq('id', ''),
      supabase.from('program_phases').delete().neq('id', ''),
      supabase.from('program_tabs').delete().neq('id', ''),
      supabase.from('program_versions').delete().neq('id', ''),
      supabase.from('client_programs').delete().neq('client_id', ''),
      supabase.from('client_peptides').delete().neq('id', ''),
      supabase.from('client_onboarding_steps').delete().gt('id', 0),
    ];
    for (const req of osDeletes) {
      const { error } = await req;
      if (error) throw error;
    }

    const parentDeletes = [
      supabase.from('programs').delete().neq('id', ''),
      supabase.from('clients').delete().is('auth_user_id', null),
      supabase.from('nurses').delete().is('auth_user_id', null),
    ];
    for (const req of parentDeletes) {
      const { error } = await req;
      if (error) throw error;
    }

    // Re-insert seed data in parent -> child order (upsert preserves any auth-linked records)
    const { error: nursesError } = await supabase
      .from('nurses')
      .upsert(INITIAL_APP_STATE.nurses.map(toNurseInsert), { onConflict: 'id' });
    if (nursesError) throw nursesError;

    const { error: clientsError } = await supabase
      .from('clients')
      .upsert(INITIAL_APP_STATE.clients.map(toClientInsert), { onConflict: 'id' });
    if (clientsError) throw clientsError;

    const { error: programsError } = await supabase
      .from('programs')
      .insert(INITIAL_APP_STATE.programs.map((p) => toProgramInsert(p, false)));
    if (programsError) throw programsError;

    if (INITIAL_APP_STATE.programVersions.length > 0) {
      const { error: verErr } = await supabase
        .from('program_versions')
        .insert(INITIAL_APP_STATE.programVersions.map(toVersionInsert));
      if (verErr) throw verErr;

      const tabs = INITIAL_APP_STATE.programVersions.flatMap((v) => v.tabs ?? []);
      if (tabs.length > 0) {
        const { error: tabErr } = await supabase
          .from('program_tabs')
          .insert(tabs.map(toTabInsert));
        if (tabErr && tabErr.code !== '42P01' && tabErr.code !== 'PGRST205') throw tabErr;
      }

      const phases = INITIAL_APP_STATE.programVersions.flatMap((v) => v.phases);
      if (phases.length > 0) {
        const { error: phErr } = await supabase
          .from('program_phases')
          .insert(phases.map(toPhaseInsert));
        if (phErr) throw phErr;
      }

      const blocks = INITIAL_APP_STATE.programVersions.flatMap((v) => v.blocks);
      if (blocks.length > 0) {
        const { error: blkErr } = await supabase
          .from('program_blocks')
          .insert(blocks.map(toBlockInsert));
        if (blkErr) throw blkErr;
      }

      // Wire latest_version_id back onto programs
      for (const prog of INITIAL_APP_STATE.programs) {
        if (prog.latestVersionId) {
          const { error: updErr } = await supabase
            .from('programs')
            .update({ latest_version_id: prog.latestVersionId })
            .eq('id', prog.id);
          if (updErr) throw updErr;
        }
      }
    }

    const stepRows: TablesInsert<'client_onboarding_steps'>[] = INITIAL_APP_STATE.clients.flatMap(
      (client) =>
        client.onboardingSteps.map((step, idx) => ({
          client_id: client.id,
          step_key: step.id,
          title: step.title,
          description: step.description,
          completed: step.completed,
          sort_order: idx + 1,
        })),
    );
    if (stepRows.length > 0) {
      const { error: stepsError } = await supabase.from('client_onboarding_steps').insert(stepRows);
      if (stepsError) throw stepsError;
    }

    const peptideRows: TablesInsert<'client_peptides'>[] = INITIAL_APP_STATE.clients.flatMap(
      (client) => client.activePeptides.map((pep) => toPeptideInsert(client.id, pep)),
    );
    if (peptideRows.length > 0) {
      const { error: pepError } = await supabase.from('client_peptides').insert(peptideRows);
      if (pepError) throw pepError;
    }

    const clientProgramRows: TablesInsert<'client_programs'>[] = INITIAL_APP_STATE.clients.flatMap(
      (client) =>
        client.assignedProgramIds.map((programId) => ({
          client_id: client.id,
          program_id: programId,
        })),
    );
    if (clientProgramRows.length > 0) {
      const { error: cpError } = await supabase.from('client_programs').insert(clientProgramRows);
      if (cpError) throw cpError;
    }

    if (INITIAL_APP_STATE.enrollments.length > 0) {
      const { error: enrErr } = await supabase
        .from('program_enrollments')
        .insert(INITIAL_APP_STATE.enrollments.map(toEnrollmentInsert));
      if (enrErr) throw enrErr;
    }

    if (INITIAL_APP_STATE.overrides.length > 0) {
      const { error: ovErr } = await supabase
        .from('enrollment_block_overrides')
        .insert(INITIAL_APP_STATE.overrides.map(toOverrideInsert));
      if (ovErr) throw ovErr;
    }

    if (INITIAL_APP_STATE.programLogs.length > 0) {
      const { error: logErr } = await supabase
        .from('client_program_logs')
        .insert(INITIAL_APP_STATE.programLogs.map(toLogInsert));
      if (logErr) throw logErr;
    }

    if (INITIAL_APP_STATE.appointments.length > 0) {
      const { error: apptError } = await supabase
        .from('appointments')
        .insert(INITIAL_APP_STATE.appointments.map(toAppointmentInsert));
      if (apptError) throw apptError;
    }

    if (INITIAL_APP_STATE.qualificationFlows.length > 0) {
      const { error: qfDel } = await supabase.from('qualification_invites').delete().neq('id', '');
      if (qfDel && qfDel.code !== '42P01' && qfDel.code !== 'PGRST205') throw qfDel;
      const { error: fDel } = await supabase.from('qualification_flows').delete().neq('id', '');
      if (fDel && fDel.code !== '42P01' && fDel.code !== 'PGRST205') throw fDel;

      const { error: qfErr } = await supabase
        .from('qualification_flows')
        .insert(INITIAL_APP_STATE.qualificationFlows.map(toQualificationFlowInsert));
      if (qfErr && qfErr.code !== '42P01' && qfErr.code !== 'PGRST205') throw qfErr;

      if (INITIAL_APP_STATE.qualificationInvites.length > 0) {
        const { error: qiErr } = await supabase
          .from('qualification_invites')
          .insert(INITIAL_APP_STATE.qualificationInvites.map(toQualificationInviteInsert));
        if (qiErr && qiErr.code !== '42P01' && qiErr.code !== 'PGRST205') throw qiErr;
      }
    }

    const { error: rsDel } = await supabase.from('thread_read_states').delete().neq('thread_id', '');
    if (rsDel && !isMissingTableError(rsDel)) throw rsDel;
    const { error: msgDel } = await supabase.from('messages').delete().neq('id', '');
    if (msgDel && !isMissingTableError(msgDel)) throw msgDel;
    const { error: thrDel } = await supabase.from('message_threads').delete().neq('id', '');
    if (thrDel && !isMissingTableError(thrDel)) throw thrDel;

    if (INITIAL_APP_STATE.messageThreads.length > 0) {
      const { error: thrErr } = await supabase
        .from('message_threads')
        .insert(INITIAL_APP_STATE.messageThreads.map(toMessageThreadInsert));
      if (thrErr && !isMissingTableError(thrErr)) throw thrErr;
    }

    if (INITIAL_APP_STATE.messages.length > 0) {
      const { error: msgErr } = await supabase
        .from('messages')
        .insert(INITIAL_APP_STATE.messages.map(toMessageInsert));
      if (msgErr && !isMissingTableError(msgErr)) throw msgErr;
    }

    if (INITIAL_APP_STATE.threadReadStates.length > 0) {
      const { error: rsErr } = await supabase
        .from('thread_read_states')
        .insert(INITIAL_APP_STATE.threadReadStates.map(toThreadReadStateInsert));
      if (rsErr && !isMissingTableError(rsErr)) throw rsErr;
    }
  },

  async upsertMessageThread(thread: MessageThread): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase
      .from('message_threads')
      .upsert(toMessageThreadInsert(thread), { onConflict: 'id' });
    if (error && !isMissingTableError(error)) throw error;
  },

  async insertMessage(message: ChatMessage): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase
      .from('messages')
      .upsert(toMessageInsert(message), {
        onConflict: 'thread_id,client_message_id',
        ignoreDuplicates: true,
      });
    if (error && !isMissingTableError(error)) throw error;
  },

  async upsertThreadReadState(readState: ThreadReadState): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase
      .from('thread_read_states')
      .upsert(toThreadReadStateInsert(readState), {
        onConflict: 'thread_id,reader_role,reader_id',
      });
    if (error && !isMissingTableError(error)) throw error;
  },

  subscribeToMessagingChanges(handlers: {
    onThreadUpsert: (thread: MessageThread) => void;
    onMessageInsert: (message: ChatMessage) => void;
    onReadStateUpsert: (readState: ThreadReadState) => void;
  }): () => void {
    if (!isSupabaseConfigured) {
      return () => {};
    }

    const channel = supabase
      .channel('novalife-messaging-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'message_threads' },
        (payload) => {
          if (payload.new && typeof payload.new === 'object' && 'id' in payload.new) {
            handlers.onThreadUpsert(mapMessageThreadRow(payload.new as Tables<'message_threads'>));
          }
        },
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          if (payload.new && typeof payload.new === 'object' && 'id' in payload.new) {
            handlers.onMessageInsert(mapMessageRow(payload.new as Tables<'messages'>));
          }
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'thread_read_states' },
        (payload) => {
          if (payload.new && typeof payload.new === 'object' && 'thread_id' in payload.new) {
            handlers.onReadStateUpsert(
              mapThreadReadStateRow(payload.new as Tables<'thread_read_states'>),
            );
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  },
};
