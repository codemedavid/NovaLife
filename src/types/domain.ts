import type {
  ChatMessage,
  MessageThread,
  ThreadReadState,
} from './messaging';
import type {
  ClientProgramLog,
  EnrollmentBlockOverride,
  ProgramEnrollment,
  ProgramPublishStatus,
  ProgramVersion,
} from './programOs';
import type {
  ProgramQualificationSubmission,
  QualificationFlow,
  QualificationInvite,
  StructuredQualificationResult,
} from './qualification';

export * from './messaging';
export * from './programOs';
export * from './qualification';

export type AppRole = 'client' | 'provider' | 'nurse';

export type QualificationStatus = 'pending_review' | 'approved_onboarding' | 'active';

export type AdministrationRoute = 'SubQ Injection' | 'IM Injection' | 'Oral / Sublingual';

export type ProgramKind = 'basic_template' | 'open_lifestyle' | 'custom';

export type AppointmentType =
  | 'home_nurse_injection'
  | 'telehealth_consult'
  | 'lab_baseline';

export type AppointmentStatus = 'scheduled' | 'en_route' | 'completed' | 'cancelled';

export interface PeptideItem {
  id: string;
  name: string;
  category: string;
  dosage: string;
  frequency: string;
  timing: string;
  route: AdministrationRoute;
  administeredBy: 'self' | 'nurse';
  status: 'active' | 'paused';
  vialRemainingPct: number;
  instructions: string;
  takenToday: boolean;
  lastTakenAt?: string;
}

export interface ProgramProduct {
  id: string;
  name: string;
  category: 'Peptide' | 'Supplement' | 'Lab Panel' | 'Concierge Kit';
  cadence: string;
}

export interface ProgramPeptideBlueprint {
  name: string;
  category: string;
  dosage: string;
  frequency: string;
  timing: string;
  route: AdministrationRoute;
  administeredBy: 'self' | 'nurse';
  instructions: string;
}

export interface ProgramTemplate {
  id: string;
  title: string;
  subtitle: string;
  kind: ProgramKind;
  category: string;
  status: ProgramPublishStatus;
  latestVersionId?: string;
  coverAccent: string;
  targetAudience: string;
  durationWeeks: number;
  summary: string;
  highlights: string[];
  includesNurseSupport: boolean;
  /** When true, clients browsing Explore must complete clinical qualification before joining */
  requiresQualification?: boolean;
  /** Optional specific QualificationFlow ID required to join this program */
  qualificationFlowId?: string;
  peptides: ProgramPeptideBlueprint[];
  products: ProgramProduct[];
  assignedClientId?: string;
}

export interface ClientOnboardingStep {
  id: string;
  title: string;
  description: string;
  completed: boolean;
}

export interface IntakeSubmission {
  inviteCode: string;
  primaryGoals: string[];
  scheduleStyle: string;
  allergies: string;
  currentMedications: string;
  preferHomeNurse: boolean;
  notes: string;
  submittedAt: string;
  /** Optional rich structured qualification assessment data (backward-compatible) */
  structuredQualification?: StructuredQualificationResult;
  /** Per-program qualification submissions keyed by programId for clients joining from Explore */
  programQualifications?: Record<string, ProgramQualificationSubmission>;
}

export interface UserAccountProfile {
  id: string;
  email: string;
  fullName: string;
  role: AppRole;
  clientId?: string;
  nurseId?: string;
  onboardingGoals: string[];
  createdAt?: string;
}

export interface ClientProfile {
  id: string;
  authUserId?: string;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  occupation: string;
  status: QualificationStatus;
  intake: IntakeSubmission;
  onboardingSteps: ClientOnboardingStep[];
  activePeptides: PeptideItem[];
  assignedProgramIds: string[];
  providerNote: string;
  joinedAt: string;
}

export interface NurseProfile {
  id: string;
  authUserId?: string;
  fullName: string;
  credentials: string;
  specialty: string;
  serviceArea: string;
  rating: number;
  completedVisits: number;
  available: boolean;
  bio: string;
  /** Optional clinical verification & visit metadata (backward-compatible with base DB rows). */
  licenseNumber?: string;
  visitDurationMinutes?: number;
  preferredTimeSlots?: string[];
  visitIncludes?: string[];
}

export interface Appointment {
  id: string;
  clientId: string;
  clientName: string;
  type: AppointmentType;
  title: string;
  dateLabel: string;
  timeSlot: string;
  locationOrLink: string;
  nurseId?: string;
  nurseName?: string;
  peptideName?: string;
  dosage?: string;
  status: AppointmentStatus;
  notes?: string;
  clinicalVisitNote?: string;
  enrollmentId?: string;
  milestoneBlockId?: string;
}

export interface AppState {
  version: number;
  role: AppRole;
  activeClientId: string;
  activeNurseId: string;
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
