import type { Session, User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  createDefaultOnboardingSteps,
  EMPTY_APP_STATE,
  EMPTY_CLIENT_FALLBACK,
  EMPTY_NURSE_FALLBACK,
} from '@/data/seed';
import { resolveClientForAuthUser } from '@/engine/authEngine';
import {
  reconcileIncomingMessage,
  resolveOrCreateThread,
  upsertReadState,
} from '@/engine/messagingEngine';
import {
  describeScheduleRule,
  extractMedicationBlueprintsFromVersion,
  getEnrollmentProgress,
  resolveProgramTabs,
  toISODate,
} from '@/engine/programEngine';
import {
  evaluateQualificationSubmission,
  generateInviteToken,
  slugifyFlowTitle,
} from '@/engine/qualificationEngine';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  AuthService,
  buildFallbackProfileFromUser,
  type AuthActionResult,
  type AuthCallbackResult,
  type SignUpPayload,
} from '@/services/authService';
import { AppRepository } from '@/services/storage';
import { SupabaseRepository } from '@/services/supabaseRepository';
import type {
  Appointment,
  AppointmentStatus,
  AppointmentType,
  AppRole,
  AppState,
  BlockScheduleRule,
  ClientProfile,
  ClientProgramLog,
  EnrollmentBlockOverride,
  IntakeSubmission,
  LogActor,
  LogStatus,
  NurseProfile,
  OverrideAction,
  PeptideItem,
  ProgramBlock,
  ProgramEnrollment,
  ProgramKind,
  ProgramLogEntry,
  ProgramPeptideBlueprint,
  ProgramPhase,
  ProgramProduct,
  ProgramQualificationSubmission,
  ProgramTab,
  ProgramTemplate,
  ProgramVersion,
  QualificationAnswerValue,
  QualificationCategory,
  QualificationFlow,
  QualificationFlowStatus,
  QualificationInvite,
  QualificationStatus,
  QualificationStep,
  ChatMessage,
  MessageParticipantRole,
  MessageThread,
  MessageThreadKind,
  ThreadReadState,
  UserAccountProfile,
} from '@/types/domain';
import { normalizeConflictKey, TIME_WINDOW_META } from '@/types/programOs';

interface NewApplicantPayload {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  occupation: string;
  intake: Omit<IntakeSubmission, 'submittedAt'>;
}

interface NewAppointmentPayload {
  clientId: string;
  type: AppointmentType;
  title: string;
  dateLabel: string;
  timeSlot: string;
  locationOrLink: string;
  nurseId?: string;
  peptideName?: string;
  dosage?: string;
  notes?: string;
  enrollmentId?: string;
  milestoneBlockId?: string;
}

export interface UpsertOverridePayload {
  enrollmentId: string;
  blockId: string;
  action: OverrideAction;
  overrideTitle?: string;
  overrideSchedule?: Partial<BlockScheduleRule>;
  overridePayload?: Record<string, unknown>;
  reason: string;
  createdBy?: LogActor;
}

export interface LogProgramBlockPayload {
  clientId: string;
  enrollmentId: string;
  block: ProgramBlock;
  logDate?: string;
  programDay: number;
  status: LogStatus;
  metricValue?: number;
  entry?: ProgramLogEntry;
  loggedBy?: LogActor;
}

interface NewProgramPayload {
  title: string;
  subtitle: string;
  kind: ProgramKind;
  targetAudience: string;
  durationWeeks: number;
  summary: string;
  highlights: string[];
  includesNurseSupport: boolean;
  requiresQualification?: boolean;
  qualificationFlowId?: string;
  peptides: ProgramPeptideBlueprint[];
  products: Omit<ProgramProduct, 'id'>[];
  assignedClientId?: string;
}

interface NewNursePayload {
  fullName: string;
  credentials: string;
  specialty: string;
  serviceArea: string;
  bio: string;
}

export interface ApproveClientOptions {
  programId?: string | null;
  providerNote?: string;
}

export interface UpdateClientPayload {
  fullName?: string;
  email?: string;
  phone?: string;
  location?: string;
  occupation?: string;
  status?: QualificationStatus;
  providerNote?: string;
  intake?: Partial<IntakeSubmission>;
}

export interface AddClientPeptidePayload {
  name: string;
  category?: string;
  dosage: string;
  frequency: string;
  timing: string;
  route?: PeptideItem['route'];
  administeredBy?: 'self' | 'nurse';
  instructions?: string;
}

export interface UpdateClientPeptidePayload {
  name?: string;
  category?: string;
  dosage?: string;
  frequency?: string;
  timing?: string;
  route?: PeptideItem['route'];
  administeredBy?: 'self' | 'nurse';
  status?: 'active' | 'paused';
  vialRemainingPct?: number;
  instructions?: string;
}

export interface UpdateProgramPayload {
  title?: string;
  subtitle?: string;
  kind?: ProgramKind;
  targetAudience?: string;
  durationWeeks?: number;
  summary?: string;
  highlights?: string[];
  includesNurseSupport?: boolean;
  requiresQualification?: boolean;
  qualificationFlowId?: string | null;
  peptides?: ProgramPeptideBlueprint[];
  products?: ProgramProduct[];
}

export interface UpdateNursePayload {
  fullName?: string;
  credentials?: string;
  specialty?: string;
  serviceArea?: string;
  bio?: string;
  available?: boolean;
}

export interface UpdateAppointmentPayload {
  type?: AppointmentType;
  title?: string;
  dateLabel?: string;
  timeSlot?: string;
  locationOrLink?: string;
  nurseId?: string | null;
  peptideName?: string | null;
  dosage?: string | null;
  status?: AppointmentStatus;
  notes?: string | null;
  clinicalVisitNote?: string | null;
}

export interface CreateQualificationFlowPayload {
  title: string;
  subtitle?: string;
  category: QualificationCategory;
  estimatedMinutes?: number;
  accentColor?: string;
  heroEyebrow?: string;
  heroHeadline?: string;
  heroBody?: string;
  heroBadges?: string[];
  linkedProgramIds?: string[];
  linkedMedications?: string[];
  defaultRecommendedProgramId?: string;
  steps?: QualificationStep[];
}

export interface CreateQualificationInvitePayload {
  flowId: string;
  programId?: string;
  recipientName?: string;
  recipientEmail?: string;
  recipientPhone?: string;
  personalNote?: string;
  customToken?: string;
}

export interface SubmitStructuredQualificationPayload {
  flowId: string;
  inviteId?: string;
  inviteToken?: string;
  programOverrideId?: string;
  existingClientId?: string;
  authUserId?: string;
  answers: Record<string, QualificationAnswerValue>;
}

export interface SubmitProgramQualificationPayload {
  clientId: string;
  programId: string;
  flowId: string;
  answers: Record<string, QualificationAnswerValue>;
}

interface AppContextValue {
  state: AppState;
  hydrated: boolean;
  welcomeCompleted: boolean;
  syncError: string | null;
  authSession: Session | null;
  authUser: User | null;
  userProfile: UserAccountProfile | null;
  isAuthenticated: boolean;
  pendingVerificationEmail: string | null;
  passwordRecoveryActive: boolean;
  activeClient: ClientProfile;
  activeNurse: NurseProfile;
  completeWelcome: () => void;
  resetWelcome: () => void;
  clearPasswordRecovery: () => void;
  signUpAccount: (payload: SignUpPayload) => Promise<AuthActionResult>;
  signInAccount: (email: string, password: string) => Promise<AuthActionResult>;
  signOutAccount: () => Promise<void>;
  verifyEmailCode: (
    email: string,
    token: string,
    type?: 'signup' | 'recovery' | 'email',
  ) => Promise<AuthActionResult>;
  resendVerificationEmail: (email: string) => Promise<AuthActionResult>;
  sendPasswordResetEmail: (email: string) => Promise<AuthActionResult>;
  updateAccountPassword: (newPassword: string) => Promise<AuthActionResult>;
  updateAccountProfile: (patch: {
    fullName?: string;
    phone?: string;
    location?: string;
    occupation?: string;
  }) => Promise<AuthActionResult>;
  handleAuthCallbackUrl: (url: string) => Promise<AuthCallbackResult>;
  refreshFromSupabase: () => Promise<void>;
  setRole: (role: AppRole) => void;
  setActiveClientId: (clientId: string) => void;
  setActiveNurseId: (nurseId: string) => void;
  resetDemoData: () => Promise<void>;
  submitQualificationIntake: (payload: NewApplicantPayload) => ClientProfile;
  createClientByAdmin: (
    payload: NewApplicantPayload & { status?: QualificationStatus; providerNote?: string },
  ) => ClientProfile;
  approveClientQualification: (
    clientId: string,
    autoAttachOrOptions?: boolean | ApproveClientOptions,
  ) => void;
  updateClient: (clientId: string, patch: UpdateClientPayload) => void;
  deleteClient: (clientId: string) => void;
  completeAllOnboardingSteps: (clientId: string) => void;
  toggleOnboardingStep: (clientId: string, stepId: string) => void;
  togglePeptideDoseToday: (clientId: string, peptideId: string) => void;
  addClientPeptide: (clientId: string, payload: AddClientPeptidePayload) => PeptideItem | null;
  updateClientPeptide: (
    clientId: string,
    peptideId: string,
    patch: UpdateClientPeptidePayload,
  ) => void;
  deleteClientPeptide: (clientId: string, peptideId: string) => void;
  refillClientPeptideVial: (clientId: string, peptideId: string) => void;
  assignProgramToClient: (clientId: string, programId: string) => void;
  unassignProgramFromClient: (clientId: string, programId: string) => void;
  createProgramTemplate: (payload: NewProgramPayload) => ProgramTemplate;
  updateProgramTemplate: (programId: string, patch: UpdateProgramPayload) => void;
  duplicateProgramTemplate: (programId: string) => ProgramTemplate | null;
  deleteProgramTemplate: (programId: string) => void;
  forkPublishedVersionToDraft: (programId: string) => ProgramVersion | null;
  saveDraftVersion: (
    programId: string,
    draftVersion: ProgramVersion,
    programPatch?: UpdateProgramPayload,
  ) => void;
  publishDraftVersion: (programId: string, draftVersionId: string) => void;
  upsertEnrollmentOverride: (payload: UpsertOverridePayload) => EnrollmentBlockOverride;
  removeEnrollmentOverride: (overrideId: string) => void;
  logProgramBlockEvent: (payload: LogProgramBlockPayload) => ClientProgramLog;
  activatePeptideFromIntro: (params: {
    clientId: string;
    enrollmentId: string;
    introBlock: Extract<ProgramBlock, { blockType: 'peptide_intro' }>;
    programDay: number;
    linkedProtocolBlock?: Extract<ProgramBlock, { blockType: 'medication_protocol' }>;
  }) => { unlockedProtocol: boolean; addedPeptide?: PeptideItem };
  bookAppointment: (payload: NewAppointmentPayload) => Appointment;
  updateAppointment: (appointmentId: string, patch: UpdateAppointmentPayload) => void;
  deleteAppointment: (appointmentId: string) => void;
  updateAppointmentStatus: (
    appointmentId: string,
    status: AppointmentStatus,
    clinicalVisitNote?: string,
  ) => void;
  addNurse: (payload: NewNursePayload) => NurseProfile;
  updateNurse: (nurseId: string, patch: UpdateNursePayload) => void;
  deleteNurse: (nurseId: string) => void;
  toggleNurseAvailability: (nurseId: string) => void;
  createQualificationFlow: (payload: CreateQualificationFlowPayload) => QualificationFlow;
  updateQualificationFlow: (
    flowId: string,
    patch: Partial<Omit<QualificationFlow, 'id' | 'createdAt'>>,
  ) => void;
  duplicateQualificationFlow: (flowId: string) => QualificationFlow | null;
  deleteQualificationFlow: (flowId: string) => void;
  createQualificationInvite: (payload: CreateQualificationInvitePayload) => QualificationInvite;
  markQualificationInviteOpened: (inviteId: string) => void;
  deleteQualificationInvite: (inviteId: string) => void;
  submitStructuredQualification: (payload: SubmitStructuredQualificationPayload) => ClientProfile | null;
  submitProgramQualification: (
    payload: SubmitProgramQualificationPayload,
  ) => { submission: ProgramQualificationSubmission; enrolled: boolean } | null;
  getOrCreateMessageThread: (payload: {
    kind: MessageThreadKind;
    clientId: string;
    nurseId?: string;
    appointmentId?: string;
    subject?: string;
  }) => MessageThread;
  sendMessage: (payload: {
    threadId: string;
    body: string;
    senderRole: MessageParticipantRole;
    senderId: string;
    senderName: string;
    appointmentId?: string;
    clientMessageId?: string;
  }) => ChatMessage | null;
  markThreadRead: (payload: {
    threadId: string;
    readerRole: MessageParticipantRole;
    readerId: string;
  }) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function mergeProgramPeptides(
  existing: PeptideItem[],
  blueprints: ProgramPeptideBlueprint[],
): { all: PeptideItem[]; added: PeptideItem[] } {
  const next = [...existing];
  const added: PeptideItem[] = [];

  for (const bp of blueprints) {
    const alreadyExists = next.some(
      (item) => item.name.toLowerCase().trim() === bp.name.toLowerCase().trim(),
    );
    if (!alreadyExists) {
      const created: PeptideItem = {
        id: makeId('pep'),
        name: bp.name,
        category: bp.category,
        dosage: bp.dosage,
        frequency: bp.frequency,
        timing: bp.timing,
        route: bp.route,
        administeredBy: bp.administeredBy,
        status: 'active',
        vialRemainingPct: 100,
        instructions: bp.instructions,
        takenToday: false,
      };
      next.push(created);
      added.push(created);
    }
  }

  return { all: next, added };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(EMPTY_APP_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [welcomeCompleted, setWelcomeCompleted] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [authSession, setAuthSession] = useState<Session | null>(null);
  const [userProfile, setUserProfile] = useState<UserAccountProfile | null>(null);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [passwordRecoveryActive, setPasswordRecoveryActive] = useState(false);
  const stateRef = useRef<AppState>(state);
  const userProfileRef = useRef<UserAccountProfile | null>(userProfile);
  const authSessionRef = useRef<Session | null>(authSession);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    userProfileRef.current = userProfile;
  }, [userProfile]);

  useEffect(() => {
    authSessionRef.current = authSession;
  }, [authSession]);

  const runRemoteSync = useCallback((label: string, op: () => Promise<void>) => {
    void op()
      .then(() => {
        setSyncError(null);
      })
      .catch((err) => {
        const message = err instanceof Error ? err.message : String(err);
        console.warn(`[NovaLife Supabase] ${label} failed:`, err);
        setSyncError(message);
      });
  }, []);

  const updateState = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const next = updater(prev);
      stateRef.current = next;
      void AppRepository.saveState(next);
      return next;
    });
  }, []);

  const refreshFromSupabase = useCallback(async () => {
    const loaded = await AppRepository.loadState();
    stateRef.current = loaded;
    setState(loaded);
  }, []);

  const hydrateAuthenticatedSession = useCallback(
    async (
      session: Session,
      baseState?: AppState,
    ): Promise<{ profile: UserAccountProfile; clientId?: string }> => {
      setAuthSession(session);
      setPendingVerificationEmail(null);

      const user = session.user;
      const fetchedProfile =
        (await AuthService.fetchUserProfile(user.id)) ?? buildFallbackProfileFromUser(user);

      let workingState = baseState ?? stateRef.current;
      let matchedClient =
        fetchedProfile.role === 'client'
          ? resolveClientForAuthUser(workingState.clients, {
              userId: user.id,
              email: user.email,
              profile: fetchedProfile,
            })
          : undefined;

      // If this newly signed-up client was created by the DB trigger after initial load, reload remote workspace
      if (fetchedProfile.role === 'client' && !matchedClient && SupabaseRepository.isEnabled()) {
        try {
          const freshState = await AppRepository.loadState();
          workingState = freshState;
          matchedClient = resolveClientForAuthUser(freshState.clients, {
            userId: user.id,
            email: user.email,
            profile: fetchedProfile,
          });
        } catch {
          // Keep current state if offline
        }
      }

      const resolvedClientId = matchedClient?.id ?? fetchedProfile.clientId;
      const resolvedProfile: UserAccountProfile = {
        ...fetchedProfile,
        clientId: resolvedClientId,
      };

      setUserProfile(resolvedProfile);
      userProfileRef.current = resolvedProfile;

      const nextState: AppState = {
        ...workingState,
        role: resolvedProfile.role,
        activeClientId:
          resolvedProfile.role === 'client' && resolvedClientId
            ? resolvedClientId
            : workingState.activeClientId,
        activeNurseId:
          resolvedProfile.role === 'nurse' && resolvedProfile.nurseId
            ? resolvedProfile.nurseId
            : workingState.activeNurseId,
      };

      stateRef.current = nextState;
      setState(nextState);
      void AppRepository.saveState(nextState);
      setWelcomeCompleted(true);
      void AppRepository.saveWelcomeCompleted(true);

      return { profile: resolvedProfile, clientId: resolvedClientId };
    },
    [],
  );

  const handleAuthCallbackUrl = useCallback(
    async (url: string): Promise<AuthCallbackResult> => {
      const result = await AuthService.handleCallbackUrl(url);
      if (result.handled && result.ok) {
        if (result.isPasswordRecovery) {
          setPasswordRecoveryActive(true);
        }
        if (result.session) {
          await hydrateAuthenticatedSession(result.session);
        }
      }
      return result;
    },
    [hydrateAuthenticatedSession],
  );

  useEffect(() => {
    let mounted = true;
    Promise.all([
      AppRepository.loadState(),
      AppRepository.loadWelcomeCompleted(),
      AuthService.getCurrentSession(),
      Linking.getInitialURL().catch(() => null),
    ]).then(async ([loaded, completed, initialSession, initialUrl]) => {
      if (!mounted) return;
      stateRef.current = loaded;
      setState(loaded);

      let activeSession = initialSession;
      if (initialUrl) {
        const callbackResult = await AuthService.handleCallbackUrl(initialUrl);
        if (mounted && callbackResult.handled && callbackResult.ok) {
          if (callbackResult.isPasswordRecovery) {
            setPasswordRecoveryActive(true);
          }
          if (callbackResult.session) {
            activeSession = callbackResult.session;
          }
        }
      }

      if (!mounted) return;
      if (activeSession?.user) {
        await hydrateAuthenticatedSession(activeSession, loaded);
      } else {
        setWelcomeCompleted(completed);
      }
      if (mounted) {
        setHydrated(true);
      }
    });

    const urlSub = Linking.addEventListener('url', ({ url }) => {
      if (url) {
        void handleAuthCallbackUrl(url);
      }
    });

    const {
      data: { subscription: authSub },
    } = isSupabaseConfigured
      ? supabase.auth.onAuthStateChange((event, session) => {
          if (!mounted) return;
          if (event === 'PASSWORD_RECOVERY') {
            setPasswordRecoveryActive(true);
          }
          if (event === 'SIGNED_OUT' || !session) {
            setAuthSession(null);
            setUserProfile(null);
            userProfileRef.current = null;
            if (event === 'SIGNED_OUT') {
              setPasswordRecoveryActive(false);
              setPendingVerificationEmail(null);
              setWelcomeCompleted(false);
              void AppRepository.saveWelcomeCompleted(false);
            }
            return;
          }
          if (
            event === 'SIGNED_IN' ||
            event === 'TOKEN_REFRESHED' ||
            event === 'USER_UPDATED' ||
            event === 'PASSWORD_RECOVERY'
          ) {
            setAuthSession(session);
            // Defer PostgREST profile lookup outside the GoTrue event callback tick
            setTimeout(() => {
              if (mounted) {
                void hydrateAuthenticatedSession(session);
              }
            }, 0);
          }
        })
      : { data: { subscription: { unsubscribe: () => {} } } };

    return () => {
      mounted = false;
      urlSub.remove();
      authSub.unsubscribe();
    };
  }, [handleAuthCallbackUrl, hydrateAuthenticatedSession]);

  const completeWelcome = useCallback(() => {
    setWelcomeCompleted(true);
    void AppRepository.saveWelcomeCompleted(true);
  }, []);

  const resetWelcome = useCallback(() => {
    setWelcomeCompleted(false);
    void AppRepository.saveWelcomeCompleted(false);
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setPasswordRecoveryActive(false);
  }, []);

  const signUpAccount = useCallback(
    async (payload: SignUpPayload): Promise<AuthActionResult> => {
      const result = await AuthService.signUp(payload);
      if (!result.ok) {
        return result;
      }

      if (result.session) {
        const hydratedInfo = await hydrateAuthenticatedSession(result.session);
        return {
          ...result,
          profile: hydratedInfo.profile,
          clientId: hydratedInfo.clientId ?? result.clientId,
        };
      }

      if (result.requiresEmailVerification) {
        setPendingVerificationEmail(payload.email.trim().toLowerCase());
        // Refresh clients list quietly so newly created DB client is reflected locally too
        if (SupabaseRepository.isEnabled()) {
          void refreshFromSupabase().catch(() => {});
        }
      }

      return result;
    },
    [hydrateAuthenticatedSession, refreshFromSupabase],
  );

  const signInAccount = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const result = await AuthService.signIn(email, password);
      if (!result.ok) {
        if (result.requiresEmailVerification) {
          setPendingVerificationEmail(email.trim().toLowerCase());
        }
        return result;
      }

      if (result.session) {
        const hydratedInfo = await hydrateAuthenticatedSession(result.session);
        return {
          ...result,
          profile: hydratedInfo.profile,
          clientId: hydratedInfo.clientId ?? result.clientId,
        };
      }

      return result;
    },
    [hydrateAuthenticatedSession],
  );

  const signOutAccount = useCallback(async () => {
    await AuthService.signOut();
    setAuthSession(null);
    setUserProfile(null);
    userProfileRef.current = null;
    setPendingVerificationEmail(null);
    setPasswordRecoveryActive(false);
    setWelcomeCompleted(false);
    void AppRepository.saveWelcomeCompleted(false);
  }, []);

  const verifyEmailCode = useCallback(
    async (
      email: string,
      token: string,
      type: 'signup' | 'recovery' | 'email' = 'signup',
    ): Promise<AuthActionResult> => {
      const result = await AuthService.verifyEmailOtp(email, token, type);
      if (!result.ok) return result;

      if (type === 'recovery') {
        setPasswordRecoveryActive(true);
      }

      if (result.session) {
        const hydratedInfo = await hydrateAuthenticatedSession(result.session);
        return {
          ...result,
          profile: hydratedInfo.profile,
          clientId: hydratedInfo.clientId ?? result.clientId,
        };
      }

      return result;
    },
    [hydrateAuthenticatedSession],
  );

  const resendVerificationEmail = useCallback(async (email: string): Promise<AuthActionResult> => {
    return AuthService.resendVerificationEmail(email);
  }, []);

  const sendPasswordResetEmail = useCallback(async (email: string): Promise<AuthActionResult> => {
    return AuthService.sendPasswordResetEmail(email);
  }, []);

  const updateAccountPassword = useCallback(
    async (newPassword: string): Promise<AuthActionResult> => {
      const result = await AuthService.updatePassword(newPassword);
      if (result.ok) {
        setPasswordRecoveryActive(false);
      }
      return result;
    },
    [],
  );

  const updateAccountProfile = useCallback(
    async (patch: {
      fullName?: string;
      phone?: string;
      location?: string;
      occupation?: string;
    }): Promise<AuthActionResult> => {
      const currentSession = authSessionRef.current;
      const currentProfile = userProfileRef.current;
      if (!currentSession?.user) {
        return { ok: false, error: 'You need to be signed in to update your account.' };
      }

      const trimmedName = patch.fullName?.trim();
      if (trimmedName) {
        const updated = await AuthService.updateUserProfile(currentSession.user.id, {
          fullName: trimmedName,
        });
        if (updated) {
          setUserProfile(updated);
          userProfileRef.current = updated;
        } else if (currentProfile) {
          const fallbackUpdated = { ...currentProfile, fullName: trimmedName };
          setUserProfile(fallbackUpdated);
          userProfileRef.current = fallbackUpdated;
        }
      }

      const linkedClient = resolveClientForAuthUser(stateRef.current.clients, {
        userId: currentSession.user.id,
        email: currentSession.user.email,
        profile: currentProfile,
      });

      if (linkedClient) {
        const nextClient: ClientProfile = {
          ...linkedClient,
          fullName: trimmedName || linkedClient.fullName,
          phone: patch.phone !== undefined ? patch.phone.trim() : linkedClient.phone,
          location: patch.location !== undefined ? patch.location.trim() : linkedClient.location,
          occupation:
            patch.occupation !== undefined ? patch.occupation.trim() : linkedClient.occupation,
        };
        updateState((prev) => ({
          ...prev,
          clients: prev.clients.map((c) => (c.id === nextClient.id ? nextClient : c)),
        }));
        runRemoteSync('updateAccountProfile', () => SupabaseRepository.updateClient(nextClient));
      }

      return { ok: true, profile: userProfileRef.current };
    },
    [runRemoteSync, updateState],
  );

  useEffect(() => {
    const unsubscribe = SupabaseRepository.subscribeToMessagingChanges({
      onThreadUpsert: (incomingThread) => {
        updateState((prev) => {
          const exists = prev.messageThreads.some((t) => t.id === incomingThread.id);
          const nextThreads = exists
            ? prev.messageThreads.map((t) => (t.id === incomingThread.id ? incomingThread : t))
            : [incomingThread, ...prev.messageThreads];
          return { ...prev, messageThreads: nextThreads };
        });
      },
      onMessageInsert: (incomingMessage) => {
        updateState((prev) => {
          const reconciled = reconcileIncomingMessage(
            { threads: prev.messageThreads, messages: prev.messages },
            incomingMessage,
          );
          if (!reconciled.inserted) return prev;
          return {
            ...prev,
            messageThreads: reconciled.threads,
            messages: reconciled.messages,
          };
        });
      },
      onReadStateUpsert: (incomingReadState) => {
        updateState((prev) => ({
          ...prev,
          threadReadStates: upsertReadState(prev.threadReadStates, incomingReadState),
        }));
      },
    });
    return unsubscribe;
  }, [updateState]);

  const setRole = useCallback(
    (role: AppRole) => {
      updateState((prev) => ({ ...prev, role }));
    },
    [updateState],
  );

  const setActiveClientId = useCallback(
    (activeClientId: string) => {
      updateState((prev) => ({ ...prev, activeClientId }));
    },
    [updateState],
  );

  const setActiveNurseId = useCallback(
    (activeNurseId: string) => {
      updateState((prev) => ({ ...prev, activeNurseId }));
    },
    [updateState],
  );

  const resetDemoData = useCallback(async () => {
    const fresh = await AppRepository.resetState();
    stateRef.current = fresh;
    setState(fresh);
    setWelcomeCompleted(false);
    setSyncError(null);
  }, []);

  const submitQualificationIntake = useCallback(
    (payload: NewApplicantPayload): ClientProfile => {
      const today = new Date().toISOString().slice(0, 10);
      const newClient: ClientProfile = {
        id: makeId('client'),
        fullName: payload.fullName.trim(),
        email: payload.email.trim(),
        phone: payload.phone.trim(),
        location: payload.location.trim() || 'Metro Area',
        occupation: payload.occupation.trim() || 'Private Client',
        status: 'pending_review',
        intake: {
          ...payload.intake,
          submittedAt: today,
        },
        onboardingSteps: createDefaultOnboardingSteps(),
        activePeptides: [],
        assignedProgramIds: [],
        providerNote: 'Submitted qualification intake — awaiting Sir Larry review.',
        joinedAt: today,
      };

      updateState((prev) => ({
        ...prev,
        activeClientId: newClient.id,
        clients: [newClient, ...prev.clients],
      }));

      runRemoteSync('submitQualificationIntake', () =>
        SupabaseRepository.createClientWithSteps(newClient),
      );

      return newClient;
    },
    [runRemoteSync, updateState],
  );

  const createClientByAdmin = useCallback(
    (
      payload: NewApplicantPayload & { status?: QualificationStatus; providerNote?: string },
    ): ClientProfile => {
      const today = new Date().toISOString().slice(0, 10);
      const initialStatus: QualificationStatus = payload.status ?? 'approved_onboarding';
      const steps = createDefaultOnboardingSteps().map((step) => ({
        ...step,
        completed: initialStatus === 'active',
      }));
      const newClient: ClientProfile = {
        id: makeId('client'),
        fullName: payload.fullName.trim(),
        email: payload.email.trim(),
        phone: payload.phone.trim(),
        location: payload.location.trim() || 'Metro Area',
        occupation: payload.occupation.trim() || 'Private Client',
        status: initialStatus,
        intake: {
          ...payload.intake,
          submittedAt: today,
        },
        onboardingSteps: steps,
        activePeptides: [],
        assignedProgramIds: [],
        providerNote:
          payload.providerNote?.trim() ||
          (initialStatus === 'active'
            ? 'Direct concierge enrollment by Sir Larry.'
            : 'Added by Sir Larry. Onboarding checklist unlocked.'),
        joinedAt: today,
      };

      updateState((prev) => ({
        ...prev,
        clients: [newClient, ...prev.clients],
      }));

      runRemoteSync('createClientByAdmin', () =>
        SupabaseRepository.createClientWithSteps(newClient),
      );

      return newClient;
    },
    [runRemoteSync, updateState],
  );

  const approveClientQualification = useCallback(
    (clientId: string, autoAttachOrOptions: boolean | ApproveClientOptions = true) => {
      const current = stateRef.current;
      const client = current.clients.find((c) => c.id === clientId);
      if (!client) return;

      let attachProgram: ProgramTemplate | undefined;
      let customNote: string | undefined;

      if (typeof autoAttachOrOptions === 'boolean') {
        if (autoAttachOrOptions) {
          attachProgram = current.programs.find((p) => p.kind === 'basic_template');
        }
      } else {
        customNote = autoAttachOrOptions.providerNote;
        if (autoAttachOrOptions.programId) {
          attachProgram = current.programs.find((p) => p.id === autoAttachOrOptions.programId);
        }
      }

      const mergedPeptides = attachProgram
        ? mergeProgramPeptides(client.activePeptides, attachProgram.peptides)
        : { all: client.activePeptides, added: [] };
      const providerNote =
        customNote?.trim() ||
        'Qualified & approved by Sir Larry. Client onboarding checklist unlocked.';

      let createdEnrollment: ProgramEnrollment | undefined;
      if (attachProgram) {
        const version =
          current.programVersions.find((v) => v.id === attachProgram?.latestVersionId) ??
          current.programVersions.find(
            (v) => v.programId === attachProgram?.id && v.status === 'published',
          );
        const alreadyActive = current.enrollments.some(
          (e) =>
            e.clientId === clientId &&
            e.programId === attachProgram?.id &&
            e.status === 'active',
        );
        if (version && !alreadyActive) {
          createdEnrollment = {
            id: makeId('enr'),
            clientId,
            programId: attachProgram.id,
            programVersionId: version.id,
            status: 'active',
            startDate: toISODate(),
            timezone: 'America/Los_Angeles',
            pausedDaysTotal: 0,
            assignedBy: 'provider',
            clinicianNotes: providerNote,
          };
        }
      }

      updateState((prev) => ({
        ...prev,
        enrollments: createdEnrollment
          ? [...prev.enrollments, createdEnrollment]
          : prev.enrollments,
        clients: prev.clients.map((item) => {
          if (item.id !== clientId) return item;
          const nextProgramIds = attachProgram
            ? Array.from(new Set([...item.assignedProgramIds, attachProgram.id]))
            : item.assignedProgramIds;

          return {
            ...item,
            status: 'approved_onboarding',
            assignedProgramIds: nextProgramIds,
            activePeptides: mergedPeptides.all,
            providerNote,
          };
        }),
      }));

      runRemoteSync('approveClientQualification', () =>
        SupabaseRepository.approveClient({
          clientId,
          status: 'approved_onboarding',
          providerNote,
          attachedProgramId: attachProgram?.id,
          enrollment: createdEnrollment,
          addedPeptides: mergedPeptides.added,
        }),
      );
    },
    [runRemoteSync, updateState],
  );

  const updateClient = useCallback(
    (clientId: string, patch: UpdateClientPayload) => {
      const current = stateRef.current.clients.find((c) => c.id === clientId);
      if (!current) return;

      const updated: ClientProfile = {
        ...current,
        fullName: patch.fullName !== undefined ? patch.fullName.trim() : current.fullName,
        email: patch.email !== undefined ? patch.email.trim() : current.email,
        phone: patch.phone !== undefined ? patch.phone.trim() : current.phone,
        location: patch.location !== undefined ? patch.location.trim() : current.location,
        occupation: patch.occupation !== undefined ? patch.occupation.trim() : current.occupation,
        status: patch.status ?? current.status,
        providerNote: patch.providerNote !== undefined ? patch.providerNote : current.providerNote,
        intake: patch.intake ? { ...current.intake, ...patch.intake } : current.intake,
      };

      updateState((prev) => ({
        ...prev,
        clients: prev.clients.map((c) => (c.id === clientId ? updated : c)),
        appointments:
          patch.fullName !== undefined
            ? prev.appointments.map((a) =>
                a.clientId === clientId ? { ...a, clientName: updated.fullName } : a,
              )
            : prev.appointments,
      }));

      runRemoteSync('updateClient', () => SupabaseRepository.updateClient(updated));
    },
    [runRemoteSync, updateState],
  );

  const deleteClient = useCallback(
    (clientId: string) => {
      updateState((prev) => {
        const nextClients = prev.clients.filter((c) => c.id !== clientId);
        const nextActiveClientId =
          prev.activeClientId === clientId
            ? (nextClients[0]?.id ?? '')
            : prev.activeClientId;
        return {
          ...prev,
          activeClientId: nextActiveClientId,
          clients: nextClients,
          appointments: prev.appointments.filter((a) => a.clientId !== clientId),
        };
      });

      runRemoteSync('deleteClient', () => SupabaseRepository.deleteClient(clientId));
    },
    [runRemoteSync, updateState],
  );

  const completeAllOnboardingSteps = useCallback(
    (clientId: string) => {
      const current = stateRef.current.clients.find((c) => c.id === clientId);
      if (!current) return;

      updateState((prev) => ({
        ...prev,
        clients: prev.clients.map((c) =>
          c.id === clientId
            ? {
                ...c,
                status: 'active',
                onboardingSteps: c.onboardingSteps.map((s) => ({ ...s, completed: true })),
              }
            : c,
        ),
      }));

      runRemoteSync('completeAllOnboardingSteps', () =>
        SupabaseRepository.completeAllOnboardingSteps(clientId),
      );
    },
    [runRemoteSync, updateState],
  );

  const toggleOnboardingStep = useCallback(
    (clientId: string, stepId: string) => {
      const current = stateRef.current;
      const client = current.clients.find((c) => c.id === clientId);
      if (!client) return;

      const targetStep = client.onboardingSteps.find((s) => s.id === stepId);
      if (!targetStep) return;

      const nextCompleted = !targetStep.completed;
      const nextSteps = client.onboardingSteps.map((step) =>
        step.id === stepId ? { ...step, completed: nextCompleted } : step,
      );
      const allDone = nextSteps.every((s) => s.completed);
      const nextStatus: QualificationStatus = allDone
        ? 'active'
        : client.status === 'active'
          ? 'active'
          : 'approved_onboarding';

      updateState((prev) => ({
        ...prev,
        clients: prev.clients.map((item) =>
          item.id === clientId
            ? {
                ...item,
                onboardingSteps: nextSteps,
                status: nextStatus,
              }
            : item,
        ),
      }));

      runRemoteSync('toggleOnboardingStep', () =>
        SupabaseRepository.updateOnboardingStep({
          clientId,
          stepKey: stepId,
          completed: nextCompleted,
          nextClientStatus: nextStatus,
        }),
      );
    },
    [runRemoteSync, updateState],
  );

  const togglePeptideDoseToday = useCallback(
    (clientId: string, peptideId: string) => {
      const current = stateRef.current;
      const client = current.clients.find((c) => c.id === clientId);
      const pep = client?.activePeptides.find((p) => p.id === peptideId);
      if (!pep) return;

      const nowLabel = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      const nextTaken = !pep.takenToday;
      const nextLastTakenAt = nextTaken ? `Today, ${nowLabel}` : pep.lastTakenAt;
      const nextVialRemainingPct = nextTaken
        ? Math.max(5, pep.vialRemainingPct - 2)
        : Math.min(100, pep.vialRemainingPct + 2);

      updateState((prev) => ({
        ...prev,
        clients: prev.clients.map((item) => {
          if (item.id !== clientId) return item;
          return {
            ...item,
            activePeptides: item.activePeptides.map((p) =>
              p.id === peptideId
                ? {
                    ...p,
                    takenToday: nextTaken,
                    lastTakenAt: nextLastTakenAt,
                    vialRemainingPct: nextVialRemainingPct,
                  }
                : p,
            ),
          };
        }),
      }));

      runRemoteSync('togglePeptideDoseToday', () =>
        SupabaseRepository.updatePeptideDose({
          peptideId,
          takenToday: nextTaken,
          lastTakenAt: nextLastTakenAt,
          vialRemainingPct: nextVialRemainingPct,
        }),
      );
    },
    [runRemoteSync, updateState],
  );

  const addClientPeptide = useCallback(
    (clientId: string, payload: AddClientPeptidePayload): PeptideItem | null => {
      const client = stateRef.current.clients.find((c) => c.id === clientId);
      if (!client || !payload.name.trim()) return null;

      const created: PeptideItem = {
        id: makeId('pep'),
        name: payload.name.trim(),
        category: payload.category?.trim() || 'Clinical Protocol',
        dosage: payload.dosage.trim() || '250 mcg',
        frequency: payload.frequency.trim() || 'Daily',
        timing: payload.timing.trim() || 'Morning · Fasted',
        route: payload.route ?? 'SubQ Injection',
        administeredBy: payload.administeredBy ?? 'self',
        status: 'active',
        vialRemainingPct: 100,
        instructions:
          payload.instructions?.trim() || 'Follow Sir Larry’s dosing guidance and log daily.',
        takenToday: false,
      };

      updateState((prev) => ({
        ...prev,
        clients: prev.clients.map((c) =>
          c.id === clientId ? { ...c, activePeptides: [...c.activePeptides, created] } : c,
        ),
      }));

      runRemoteSync('addClientPeptide', () =>
        SupabaseRepository.addClientPeptide(clientId, created),
      );

      return created;
    },
    [runRemoteSync, updateState],
  );

  const updateClientPeptide = useCallback(
    (clientId: string, peptideId: string, patch: UpdateClientPeptidePayload) => {
      const client = stateRef.current.clients.find((c) => c.id === clientId);
      const existing = client?.activePeptides.find((p) => p.id === peptideId);
      if (!existing) return;

      const updated: PeptideItem = {
        ...existing,
        name: patch.name !== undefined ? patch.name.trim() : existing.name,
        category: patch.category !== undefined ? patch.category.trim() : existing.category,
        dosage: patch.dosage !== undefined ? patch.dosage.trim() : existing.dosage,
        frequency: patch.frequency !== undefined ? patch.frequency.trim() : existing.frequency,
        timing: patch.timing !== undefined ? patch.timing.trim() : existing.timing,
        route: patch.route ?? existing.route,
        administeredBy: patch.administeredBy ?? existing.administeredBy,
        status: patch.status ?? existing.status,
        vialRemainingPct:
          patch.vialRemainingPct !== undefined
            ? Math.max(0, Math.min(100, Math.round(patch.vialRemainingPct)))
            : existing.vialRemainingPct,
        instructions:
          patch.instructions !== undefined ? patch.instructions.trim() : existing.instructions,
      };

      updateState((prev) => ({
        ...prev,
        clients: prev.clients.map((c) =>
          c.id === clientId
            ? {
                ...c,
                activePeptides: c.activePeptides.map((p) => (p.id === peptideId ? updated : p)),
              }
            : c,
        ),
      }));

      runRemoteSync('updateClientPeptide', () => SupabaseRepository.updateClientPeptide(updated));
    },
    [runRemoteSync, updateState],
  );

  const deleteClientPeptide = useCallback(
    (clientId: string, peptideId: string) => {
      updateState((prev) => ({
        ...prev,
        clients: prev.clients.map((c) =>
          c.id === clientId
            ? { ...c, activePeptides: c.activePeptides.filter((p) => p.id !== peptideId) }
            : c,
        ),
      }));

      runRemoteSync('deleteClientPeptide', () => SupabaseRepository.deleteClientPeptide(peptideId));
    },
    [runRemoteSync, updateState],
  );

  const refillClientPeptideVial = useCallback(
    (clientId: string, peptideId: string) => {
      updateClientPeptide(clientId, peptideId, { vialRemainingPct: 100 });
    },
    [updateClientPeptide],
  );

  const assignProgramToClient = useCallback(
    (clientId: string, programId: string) => {
      const current = stateRef.current;
      const program = current.programs.find((p) => p.id === programId);
      const client = current.clients.find((c) => c.id === clientId);
      if (!program || !client) return;

      const version =
        current.programVersions.find((v) => v.id === program.latestVersionId) ??
        current.programVersions.find(
          (v) => v.programId === program.id && v.status === 'published',
        ) ??
        current.programVersions.find((v) => v.programId === program.id);

      const unlockedVersionBlueprints = version
        ? (() => {
            const introIds = new Set(
              version.blocks
                .filter((b) => b.blockType === 'peptide_intro')
                .map((b) => b.id),
            );
            return version.blocks
              .filter(
                (b): b is Extract<ProgramBlock, { blockType: 'medication_protocol' }> =>
                  b.blockType === 'medication_protocol' &&
                  !(b.schedule.prerequisiteBlockId && introIds.has(b.schedule.prerequisiteBlockId)),
              )
              .map((b) => ({
                name: b.payload.compoundName,
                category: b.payload.category,
                dosage: b.payload.dosage,
                frequency: describeScheduleRule(b),
                timing: TIME_WINDOW_META[b.schedule.timeWindow].label,
                route: b.payload.route,
                administeredBy: b.payload.administeredBy,
                instructions: b.payload.instructions,
              }));
          })()
        : program.peptides;
      const merged = mergeProgramPeptides(
        client.activePeptides,
        version ? unlockedVersionBlueprints : program.peptides,
      );

      const existingActiveEnrollment = current.enrollments.find(
        (e) => e.clientId === clientId && e.programId === programId && e.status === 'active',
      );
      const newEnrollment: ProgramEnrollment | undefined =
        version && !existingActiveEnrollment
          ? {
              id: makeId('enr'),
              clientId,
              programId,
              programVersionId: version.id,
              status: 'active',
              startDate: toISODate(),
              timezone: 'America/Los_Angeles',
              pausedDaysTotal: 0,
              assignedBy: current.role === 'client' ? 'self' : 'provider',
              clinicianNotes: '',
            }
          : undefined;

      updateState((prev) => ({
        ...prev,
        enrollments: newEnrollment ? [...prev.enrollments, newEnrollment] : prev.enrollments,
        clients: prev.clients.map((item) => {
          if (item.id !== clientId) return item;
          const assignedProgramIds = Array.from(new Set([...item.assignedProgramIds, program.id]));
          return {
            ...item,
            assignedProgramIds,
            activePeptides: merged.all,
          };
        }),
      }));

      runRemoteSync('assignProgramToClient', () =>
        newEnrollment
          ? SupabaseRepository.createEnrollment({
              enrollment: newEnrollment,
              addedPeptides: merged.added,
            })
          : SupabaseRepository.assignProgram({
              clientId,
              programId,
              addedPeptides: merged.added,
            }),
      );
    },
    [runRemoteSync, updateState],
  );

  const unassignProgramFromClient = useCallback(
    (clientId: string, programId: string) => {
      updateState((prev) => ({
        ...prev,
        enrollments: prev.enrollments.map((e) =>
          e.clientId === clientId && e.programId === programId && e.status === 'active'
            ? { ...e, status: 'archived' }
            : e,
        ),
        clients: prev.clients.map((item) =>
          item.id === clientId
            ? {
                ...item,
                assignedProgramIds: item.assignedProgramIds.filter((id) => id !== programId),
              }
            : item,
        ),
      }));

      runRemoteSync('unassignProgramFromClient', () =>
        SupabaseRepository.unassignProgram(clientId, programId),
      );
    },
    [runRemoteSync, updateState],
  );

  const createProgramTemplate = useCallback(
    (payload: NewProgramPayload): ProgramTemplate => {
      const programId = makeId('prog');
      const versionId = makeId('ver');
      const phaseId = makeId('ph');
      const flowTabId = makeId('tab');
      const logsTabId = makeId('tab');
      const durationWeeks = payload.durationWeeks || 8;
      const durationDays = Math.max(7, durationWeeks * 7);

      const initialTabs: ProgramTab[] = [
        {
          id: flowTabId,
          programVersionId: versionId,
          title: 'Course Flow',
          subtitle: 'Step-by-step tasks, briefings & peptide unlocks',
          layout: 'flow',
          sortOrder: 1,
        },
        {
          id: logsTabId,
          programVersionId: versionId,
          title: 'Progress',
          subtitle: 'Adherence & check-in telemetry',
          layout: 'logs',
          sortOrder: 2,
        },
      ];

      const initialBlocks: ProgramBlock[] = payload.peptides.map((pep, idx) => ({
        id: makeId('blk'),
        programVersionId: versionId,
        phaseId,
        tabId: flowTabId,
        blockType: 'medication_protocol',
        pillar: 'clinical',
        authority: 'clinician_locked',
        title: pep.name,
        subtitle: `${pep.dosage} · ${pep.frequency}`,
        sortOrder: idx + 1,
        isRequired: true,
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
      }));

      // Add a default afternoon energy check-in so every new program immediately generates telemetry
      initialBlocks.push({
        id: makeId('blk'),
        programVersionId: versionId,
        phaseId,
        tabId: flowTabId,
        blockType: 'structured_checkin_log',
        pillar: 'telemetry',
        authority: 'clinician_locked',
        title: 'Daily Energy & Protocol Check-In',
        subtitle: '10-sec progress telemetry',
        sortOrder: initialBlocks.length + 1,
        isRequired: true,
        schedule: {
          recurrence: 'daily',
          startDay: 1,
          endDay: durationDays,
          timeWindow: 'afternoon',
        },
        payload: {
          prompt: 'Rate your daily energy and clarity',
          metrics: [{ key: 'energy', label: 'Daily Energy', kind: 'scale_1_5', alertBelow: 2 }],
          symptomTags: ['Clear', 'Fatigue', 'Mild Headache'],
          allowNote: true,
        },
      });

      const initialVersion: ProgramVersion = {
        id: versionId,
        programId,
        versionNumber: 1,
        status: 'published',
        durationDays,
        changelog: 'Initial published version',
        publishedAt: new Date().toISOString(),
        tabs: initialTabs,
        phases: [
          {
            id: phaseId,
            programVersionId: versionId,
            phaseIndex: 1,
            title: 'Phase 1: Core Protocol',
            goal: payload.summary.trim() || 'Build daily consistency and track baseline outcomes.',
            startDay: 1,
            endDay: durationDays,
          },
        ],
        blocks: initialBlocks,
      };

      const created: ProgramTemplate = {
        id: programId,
        title: payload.title.trim(),
        subtitle: payload.subtitle.trim() || 'Custom NovaLife care protocol',
        kind: payload.kind,
        category:
          payload.kind === 'open_lifestyle'
            ? 'Executive Longevity'
            : payload.kind === 'custom'
              ? 'Custom Concierge'
              : 'Clinical Foundation',
        status: 'published',
        latestVersionId: versionId,
        coverAccent: '#10281E',
        targetAudience: payload.targetAudience.trim() || 'Private Clients',
        durationWeeks,
        summary: payload.summary.trim(),
        highlights: payload.highlights.filter((h) => h.trim().length > 0),
        includesNurseSupport: payload.includesNurseSupport,
        requiresQualification: Boolean(payload.requiresQualification),
        qualificationFlowId: payload.requiresQualification
          ? payload.qualificationFlowId || undefined
          : undefined,
        peptides: payload.peptides,
        products: payload.products.map((prod) => ({
          ...prod,
          id: makeId('prod'),
        })),
        assignedClientId: payload.assignedClientId,
      };

      const assignedClient = payload.assignedClientId
        ? stateRef.current.clients.find((c) => c.id === payload.assignedClientId)
        : undefined;
      const merged = assignedClient
        ? mergeProgramPeptides(assignedClient.activePeptides, created.peptides)
        : { all: [], added: [] };
      const enrollment: ProgramEnrollment | undefined = payload.assignedClientId
        ? {
            id: makeId('enr'),
            clientId: payload.assignedClientId,
            programId: created.id,
            programVersionId: versionId,
            status: 'active',
            startDate: toISODate(),
            timezone: 'America/Los_Angeles',
            pausedDaysTotal: 0,
            assignedBy: 'provider',
            clinicianNotes: 'Custom program assigned at creation.',
          }
        : undefined;

      updateState((prev) => {
        const nextPrograms = [created, ...prev.programs];
        const nextClients = payload.assignedClientId
          ? prev.clients.map((client) => {
              if (client.id !== payload.assignedClientId) return client;
              return {
                ...client,
                assignedProgramIds: Array.from(new Set([...client.assignedProgramIds, created.id])),
                activePeptides: merged.all,
              };
            })
          : prev.clients;

        return {
          ...prev,
          programs: nextPrograms,
          programVersions: [...prev.programVersions, initialVersion],
          enrollments: enrollment ? [...prev.enrollments, enrollment] : prev.enrollments,
          clients: nextClients,
        };
      });

      runRemoteSync('createProgramTemplate', () =>
        SupabaseRepository.createProgram({
          program: created,
          version: initialVersion,
          enrollment,
          addedPeptidesForAssignedClient: merged.added,
        }),
      );

      return created;
    },
    [runRemoteSync, updateState],
  );

  const forkPublishedVersionToDraft = useCallback(
    (programId: string): ProgramVersion | null => {
      const current = stateRef.current;
      const program = current.programs.find((p) => p.id === programId);
      if (!program) return null;

      // Return existing draft if one already exists
      const existingDraft = current.programVersions.find(
        (v) => v.programId === programId && v.status === 'draft',
      );
      if (existingDraft) return existingDraft;

      const versionsForProgram = current.programVersions.filter((v) => v.programId === programId);
      const source =
        versionsForProgram.find((v) => v.id === program.latestVersionId) ??
        versionsForProgram[versionsForProgram.length - 1];

      const nextVersionNumber =
        versionsForProgram.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1;
      const newVersionId = makeId('ver');

      const tabIdMap = new Map<string, string>();
      const sourceTabs = source ? resolveProgramTabs(source) : [];
      const clonedTabs: ProgramTab[] =
        sourceTabs.length > 0
          ? sourceTabs.map((t, idx) => {
              const nextId = makeId('tab');
              tabIdMap.set(t.id, nextId);
              return {
                ...t,
                id: nextId,
                programVersionId: newVersionId,
                sortOrder: t.sortOrder || idx + 1,
              };
            })
          : [
              {
                id: makeId('tab'),
                programVersionId: newVersionId,
                title: 'Course Flow',
                subtitle: 'Step-by-step modules & peptide unlocks',
                layout: 'flow',
                sortOrder: 1,
              },
              {
                id: makeId('tab'),
                programVersionId: newVersionId,
                title: 'Progress',
                subtitle: 'Adherence & telemetry',
                layout: 'logs',
                sortOrder: 2,
              },
            ];

      const phaseIdMap = new Map<string, string>();
      const clonedPhases: ProgramPhase[] = source
        ? source.phases.map((ph) => {
            const nextId = makeId('ph');
            phaseIdMap.set(ph.id, nextId);
            return { ...ph, id: nextId, programVersionId: newVersionId };
          })
        : [
            {
              id: makeId('ph'),
              programVersionId: newVersionId,
              phaseIndex: 1,
              title: 'Phase 1: Foundation',
              goal: program.summary,
              startDay: 1,
              endDay: Math.max(7, program.durationWeeks * 7),
            },
          ];

      const blockIdMap = new Map<string, string>();
      if (source) {
        for (const blk of source.blocks) {
          blockIdMap.set(blk.id, makeId('blk'));
        }
      }

      const defaultFlowTabId =
        clonedTabs.find((t) => t.layout === 'flow')?.id ?? clonedTabs[0]?.id;

      const clonedBlocks: ProgramBlock[] = source
        ? source.blocks.map((blk) => {
            const nextPayload =
              blk.blockType === 'peptide_intro'
                ? {
                    ...blk.payload,
                    linkedProtocolBlockId: blk.payload.linkedProtocolBlockId
                      ? blockIdMap.get(blk.payload.linkedProtocolBlockId)
                      : undefined,
                  }
                : { ...blk.payload };

            return {
              ...blk,
              id: blockIdMap.get(blk.id) ?? makeId('blk'),
              programVersionId: newVersionId,
              phaseId: blk.phaseId ? phaseIdMap.get(blk.phaseId) : clonedPhases[0]?.id,
              tabId: blk.tabId ? (tabIdMap.get(blk.tabId) ?? defaultFlowTabId) : defaultFlowTabId,
              schedule: {
                ...blk.schedule,
                prerequisiteBlockId: blk.schedule.prerequisiteBlockId
                  ? blockIdMap.get(blk.schedule.prerequisiteBlockId)
                  : undefined,
              },
              payload: nextPayload,
            } as ProgramBlock;
          })
        : [];

      const draft: ProgramVersion = {
        id: newVersionId,
        programId,
        versionNumber: nextVersionNumber,
        status: 'draft',
        durationDays: source?.durationDays ?? Math.max(7, program.durationWeeks * 7),
        changelog: `Draft v${nextVersionNumber}`,
        tabs: clonedTabs,
        phases: clonedPhases,
        blocks: clonedBlocks,
      };

      updateState((prev) => ({
        ...prev,
        programVersions: [...prev.programVersions, draft],
      }));

      runRemoteSync('forkPublishedVersionToDraft', () =>
        SupabaseRepository.saveProgramVersionGraph({
          program,
          version: draft,
          setAsLatest: false,
        }),
      );

      return draft;
    },
    [runRemoteSync, updateState],
  );

  const saveDraftVersion = useCallback(
    (programId: string, draftVersion: ProgramVersion, programPatch?: UpdateProgramPayload) => {
      const current = stateRef.current;
      const existingProgram = current.programs.find((p) => p.id === programId);
      if (!existingProgram) return;

      const updatedProgram: ProgramTemplate = programPatch
        ? {
            ...existingProgram,
            title: programPatch.title !== undefined ? programPatch.title.trim() : existingProgram.title,
            subtitle:
              programPatch.subtitle !== undefined
                ? programPatch.subtitle.trim()
                : existingProgram.subtitle,
            kind: programPatch.kind ?? existingProgram.kind,
            targetAudience:
              programPatch.targetAudience !== undefined
                ? programPatch.targetAudience.trim()
                : existingProgram.targetAudience,
            durationWeeks: Math.max(1, Math.ceil(draftVersion.durationDays / 7)),
            summary:
              programPatch.summary !== undefined
                ? programPatch.summary.trim()
                : existingProgram.summary,
            includesNurseSupport:
              programPatch.includesNurseSupport ?? existingProgram.includesNurseSupport,
          }
        : existingProgram;

      updateState((prev) => ({
        ...prev,
        programs: prev.programs.map((p) => (p.id === programId ? updatedProgram : p)),
        programVersions: prev.programVersions.some((v) => v.id === draftVersion.id)
          ? prev.programVersions.map((v) => (v.id === draftVersion.id ? draftVersion : v))
          : [...prev.programVersions, draftVersion],
      }));

      runRemoteSync('saveDraftVersion', () =>
        SupabaseRepository.saveProgramVersionGraph({
          program: updatedProgram,
          version: draftVersion,
          setAsLatest: false,
        }),
      );
    },
    [runRemoteSync, updateState],
  );

  const publishDraftVersion = useCallback(
    (programId: string, draftVersionId: string) => {
      const current = stateRef.current;
      const program = current.programs.find((p) => p.id === programId);
      const draft = current.programVersions.find(
        (v) => v.id === draftVersionId && v.programId === programId,
      );
      if (!program || !draft) return;

      const publishedVersion: ProgramVersion = {
        ...draft,
        status: 'published',
        publishedAt: new Date().toISOString(),
      };

      const derivedPeptides = extractMedicationBlueprintsFromVersion(publishedVersion);
      const updatedProgram: ProgramTemplate = {
        ...program,
        status: 'published',
        latestVersionId: publishedVersion.id,
        durationWeeks: Math.max(1, Math.ceil(publishedVersion.durationDays / 7)),
        peptides: derivedPeptides.length > 0 ? derivedPeptides : program.peptides,
      };

      updateState((prev) => ({
        ...prev,
        programs: prev.programs.map((p) => (p.id === programId ? updatedProgram : p)),
        programVersions: prev.programVersions.map((v) =>
          v.id === draftVersionId ? publishedVersion : v,
        ),
      }));

      runRemoteSync('publishDraftVersion', () =>
        SupabaseRepository.saveProgramVersionGraph({
          program: updatedProgram,
          version: publishedVersion,
          setAsLatest: true,
        }),
      );
    },
    [runRemoteSync, updateState],
  );

  const upsertEnrollmentOverride = useCallback(
    (payload: UpsertOverridePayload): EnrollmentBlockOverride => {
      const current = stateRef.current;
      const existing = current.overrides.find(
        (o) => o.enrollmentId === payload.enrollmentId && o.blockId === payload.blockId,
      );

      const nextOverride: EnrollmentBlockOverride = {
        id: existing?.id ?? makeId('ov'),
        enrollmentId: payload.enrollmentId,
        blockId: payload.blockId,
        action: payload.action,
        overrideTitle: payload.overrideTitle,
        overrideSchedule: payload.overrideSchedule,
        overridePayload: payload.overridePayload,
        reason: payload.reason.trim() || 'Clinician adjustment',
        createdBy: payload.createdBy ?? 'provider',
      };

      updateState((prev) => ({
        ...prev,
        overrides: existing
          ? prev.overrides.map((o) => (o.id === existing.id ? nextOverride : o))
          : [...prev.overrides, nextOverride],
      }));

      runRemoteSync('upsertEnrollmentOverride', () =>
        SupabaseRepository.upsertEnrollmentOverride(nextOverride),
      );

      return nextOverride;
    },
    [runRemoteSync, updateState],
  );

  const removeEnrollmentOverride = useCallback(
    (overrideId: string) => {
      updateState((prev) => ({
        ...prev,
        overrides: prev.overrides.filter((o) => o.id !== overrideId),
      }));

      runRemoteSync('removeEnrollmentOverride', () =>
        SupabaseRepository.deleteEnrollmentOverride(overrideId),
      );
    },
    [runRemoteSync, updateState],
  );

  const logProgramBlockEvent = useCallback(
    (payload: LogProgramBlockPayload): ClientProgramLog => {
      const logDate = payload.logDate ?? toISODate();
      const now = new Date();
      const timeLabel = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

      const createdLog: ClientProgramLog = {
        id: makeId('log'),
        clientId: payload.clientId,
        enrollmentId: payload.enrollmentId,
        blockId: payload.block.id,
        blockType: payload.block.blockType,
        pillar: payload.block.pillar,
        logDate,
        programDay: Math.max(1, payload.programDay),
        status: payload.status,
        metricValue: payload.metricValue,
        entry: {
          ...payload.entry,
          takenAt: payload.entry?.takenAt ?? timeLabel,
        },
        loggedBy: payload.loggedBy ?? 'client',
        loggedAt: now.toISOString(),
      };

      // Sync client_peptides if logging today's medication_protocol block
      let peptideSync:
        | {
            peptideId: string;
            takenToday: boolean;
            lastTakenAt?: string;
            vialRemainingPct: number;
          }
        | undefined;

      if (payload.block.blockType === 'medication_protocol' && logDate === toISODate()) {
        const compoundName = payload.block.payload.compoundName.toLowerCase().trim();
        const client = stateRef.current.clients.find((c) => c.id === payload.clientId);
        const matchedPep = client?.activePeptides.find(
          (p) => p.name.toLowerCase().trim() === compoundName,
        );
        if (matchedPep) {
          const taken = payload.status === 'completed' || payload.status === 'partial';
          peptideSync = {
            peptideId: matchedPep.id,
            takenToday: taken,
            lastTakenAt: taken ? `Today, ${timeLabel}` : matchedPep.lastTakenAt,
            vialRemainingPct: taken
              ? Math.max(5, matchedPep.vialRemainingPct - 3)
              : matchedPep.vialRemainingPct,
          };
        }
      }

      updateState((prev) => ({
        ...prev,
        programLogs: [...prev.programLogs, createdLog],
        clients: peptideSync
          ? prev.clients.map((c) =>
              c.id === payload.clientId
                ? {
                    ...c,
                    activePeptides: c.activePeptides.map((p) =>
                      p.id === peptideSync.peptideId
                        ? {
                            ...p,
                            takenToday: peptideSync.takenToday,
                            lastTakenAt: peptideSync.lastTakenAt,
                            vialRemainingPct: peptideSync.vialRemainingPct,
                          }
                        : p,
                    ),
                  }
                : c,
            )
          : prev.clients,
      }));

      runRemoteSync('logProgramBlockEvent', () =>
        SupabaseRepository.appendProgramLog({
          log: createdLog,
          peptideSync,
        }),
      );

      return createdLog;
    },
    [runRemoteSync, updateState],
  );

  const activatePeptideFromIntro = useCallback(
    (params: {
      clientId: string;
      enrollmentId: string;
      introBlock: Extract<ProgramBlock, { blockType: 'peptide_intro' }>;
      programDay: number;
      linkedProtocolBlock?: Extract<ProgramBlock, { blockType: 'medication_protocol' }>;
    }): { unlockedProtocol: boolean; addedPeptide?: PeptideItem } => {
      const { clientId, enrollmentId, introBlock, programDay, linkedProtocolBlock } = params;
      const isSelfUnlock = introBlock.payload.activationMode === 'self_unlock';

      logProgramBlockEvent({
        clientId,
        enrollmentId,
        block: introBlock,
        logDate: toISODate(),
        programDay,
        status: 'completed',
        entry: {
          readCompleted: true,
          selectedOption: isSelfUnlock ? 'Protocol Unlocked & Activated' : 'Provider Consult Requested',
          note: isSelfUnlock
            ? `Unlocked ${introBlock.payload.compoundName} in course flow.`
            : `Requested clinician review for ${introBlock.payload.compoundName}.`,
        },
      });

      if (!isSelfUnlock) {
        return { unlockedProtocol: false };
      }

      const client = stateRef.current.clients.find((c) => c.id === clientId);
      if (!client) {
        return { unlockedProtocol: true };
      }

      const compoundName = linkedProtocolBlock?.payload.compoundName ?? introBlock.payload.compoundName;
      const alreadyActive = client.activePeptides.some(
        (p) => p.name.toLowerCase().trim() === compoundName.toLowerCase().trim(),
      );

      if (alreadyActive) {
        return { unlockedProtocol: true };
      }

      const createdPeptide = addClientPeptide(clientId, {
        name: compoundName,
        category: linkedProtocolBlock?.payload.category ?? introBlock.payload.category,
        dosage: linkedProtocolBlock?.payload.dosage ?? introBlock.payload.dosageOverview,
        frequency: linkedProtocolBlock
          ? describeScheduleRule(linkedProtocolBlock)
          : introBlock.payload.dosageOverview,
        timing: linkedProtocolBlock
          ? TIME_WINDOW_META[linkedProtocolBlock.schedule.timeWindow].label
          : TIME_WINDOW_META[introBlock.schedule.timeWindow].label,
        route: linkedProtocolBlock?.payload.route ?? introBlock.payload.route,
        administeredBy:
          linkedProtocolBlock?.payload.administeredBy ?? introBlock.payload.administeredBy,
        instructions:
          linkedProtocolBlock?.payload.instructions ?? introBlock.payload.safetyNote,
      });

      return { unlockedProtocol: true, addedPeptide: createdPeptide ?? undefined };
    },
    [addClientPeptide, logProgramBlockEvent],
  );

  const updateProgramTemplate = useCallback(
    (programId: string, patch: UpdateProgramPayload) => {
      const existing = stateRef.current.programs.find((p) => p.id === programId);
      if (!existing) return;

      const updated: ProgramTemplate = {
        ...existing,
        title: patch.title !== undefined ? patch.title.trim() : existing.title,
        subtitle: patch.subtitle !== undefined ? patch.subtitle.trim() : existing.subtitle,
        kind: patch.kind ?? existing.kind,
        targetAudience:
          patch.targetAudience !== undefined
            ? patch.targetAudience.trim()
            : existing.targetAudience,
        durationWeeks: patch.durationWeeks ?? existing.durationWeeks,
        summary: patch.summary !== undefined ? patch.summary.trim() : existing.summary,
        highlights: patch.highlights ?? existing.highlights,
        includesNurseSupport: patch.includesNurseSupport ?? existing.includesNurseSupport,
        requiresQualification:
          patch.requiresQualification !== undefined
            ? patch.requiresQualification
            : existing.requiresQualification,
        qualificationFlowId:
          patch.requiresQualification === false
            ? undefined
            : patch.qualificationFlowId !== undefined
              ? patch.qualificationFlowId || undefined
              : existing.qualificationFlowId,
        peptides: patch.peptides ?? existing.peptides,
        products: patch.products ?? existing.products,
      };

      updateState((prev) => ({
        ...prev,
        programs: prev.programs.map((p) => (p.id === programId ? updated : p)),
      }));

      runRemoteSync('updateProgramTemplate', () => SupabaseRepository.updateProgram(updated));
    },
    [runRemoteSync, updateState],
  );

  const duplicateProgramTemplate = useCallback(
    (programId: string): ProgramTemplate | null => {
      const existing = stateRef.current.programs.find((p) => p.id === programId);
      if (!existing) return null;

      return createProgramTemplate({
        title: `${existing.title} (Copy)`,
        subtitle: existing.subtitle,
        kind: existing.kind === 'custom' ? 'basic_template' : existing.kind,
        targetAudience: existing.targetAudience,
        durationWeeks: existing.durationWeeks,
        summary: existing.summary,
        highlights: [...existing.highlights],
        includesNurseSupport: existing.includesNurseSupport,
        requiresQualification: existing.requiresQualification,
        qualificationFlowId: existing.qualificationFlowId,
        peptides: existing.peptides.map((p) => ({ ...p })),
        products: existing.products.map(({ name, category, cadence }) => ({
          name,
          category,
          cadence,
        })),
      });
    },
    [createProgramTemplate],
  );

  const deleteProgramTemplate = useCallback(
    (programId: string) => {
      updateState((prev) => ({
        ...prev,
        programs: prev.programs.filter((p) => p.id !== programId),
        clients: prev.clients.map((c) => ({
          ...c,
          assignedProgramIds: c.assignedProgramIds.filter((id) => id !== programId),
        })),
      }));

      runRemoteSync('deleteProgramTemplate', () => SupabaseRepository.deleteProgram(programId));
    },
    [runRemoteSync, updateState],
  );

  const bookAppointment = useCallback(
    (payload: NewAppointmentPayload): Appointment => {
      const current = stateRef.current;
      const client = current.clients.find((c) => c.id === payload.clientId);
      const nurse = payload.nurseId
        ? current.nurses.find((n) => n.id === payload.nurseId)
        : undefined;

      const created: Appointment = {
        id: makeId('appt'),
        clientId: payload.clientId,
        clientName: client?.fullName ?? 'NovaLife Client',
        type: payload.type,
        title: payload.title,
        dateLabel: payload.dateLabel,
        timeSlot: payload.timeSlot,
        locationOrLink: payload.locationOrLink,
        nurseId: nurse?.id,
        nurseName: nurse?.fullName,
        peptideName: payload.peptideName,
        dosage: payload.dosage,
        status: 'scheduled',
        notes: payload.notes,
        enrollmentId: payload.enrollmentId,
        milestoneBlockId: payload.milestoneBlockId,
      };

      let nextClientStatus: QualificationStatus | undefined;
      if (client) {
        const updatedSteps = client.onboardingSteps.map((step) =>
          step.id === 'step-kickoff' ? { ...step, completed: true } : step,
        );
        const allDone = updatedSteps.every((s) => s.completed);
        if (allDone && client.status === 'approved_onboarding') {
          nextClientStatus = 'active';
        }
      }

      updateState((prev) => ({
        ...prev,
        appointments: [created, ...prev.appointments],
        clients: prev.clients.map((c) => {
          if (c.id !== payload.clientId) return c;
          const updatedSteps = c.onboardingSteps.map((step) =>
            step.id === 'step-kickoff' ? { ...step, completed: true } : step,
          );
          const allDone = updatedSteps.every((s) => s.completed);
          return {
            ...c,
            onboardingSteps: updatedSteps,
            status: allDone && c.status === 'approved_onboarding' ? 'active' : c.status,
          };
        }),
      }));

      runRemoteSync('bookAppointment', () =>
        SupabaseRepository.bookAppointment({
          appointment: created,
          nextClientStatus,
        }),
      );

      return created;
    },
    [runRemoteSync, updateState],
  );

  const updateAppointment = useCallback(
    (appointmentId: string, patch: UpdateAppointmentPayload) => {
      const current = stateRef.current;
      const existing = current.appointments.find((a) => a.id === appointmentId);
      if (!existing) return;

      let nextNurseId = existing.nurseId;
      let nextNurseName = existing.nurseName;
      if (patch.nurseId !== undefined) {
        if (patch.nurseId === null || patch.nurseId === '') {
          nextNurseId = undefined;
          nextNurseName = undefined;
        } else {
          const nurse = current.nurses.find((n) => n.id === patch.nurseId);
          nextNurseId = nurse?.id;
          nextNurseName = nurse?.fullName;
        }
      }

      const updated: Appointment = {
        ...existing,
        type: patch.type ?? existing.type,
        title: patch.title !== undefined ? patch.title.trim() : existing.title,
        dateLabel: patch.dateLabel !== undefined ? patch.dateLabel.trim() : existing.dateLabel,
        timeSlot: patch.timeSlot !== undefined ? patch.timeSlot.trim() : existing.timeSlot,
        locationOrLink:
          patch.locationOrLink !== undefined
            ? patch.locationOrLink.trim()
            : existing.locationOrLink,
        nurseId: nextNurseId,
        nurseName: nextNurseName,
        peptideName:
          patch.peptideName !== undefined
            ? patch.peptideName || undefined
            : existing.peptideName,
        dosage: patch.dosage !== undefined ? patch.dosage || undefined : existing.dosage,
        status: patch.status ?? existing.status,
        notes: patch.notes !== undefined ? patch.notes || undefined : existing.notes,
        clinicalVisitNote:
          patch.clinicalVisitNote !== undefined
            ? patch.clinicalVisitNote || undefined
            : existing.clinicalVisitNote,
      };

      updateState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) => (a.id === appointmentId ? updated : a)),
      }));

      runRemoteSync('updateAppointment', () => SupabaseRepository.updateAppointment(updated));
    },
    [runRemoteSync, updateState],
  );

  const deleteAppointment = useCallback(
    (appointmentId: string) => {
      updateState((prev) => ({
        ...prev,
        appointments: prev.appointments.filter((a) => a.id !== appointmentId),
      }));

      runRemoteSync('deleteAppointment', () => SupabaseRepository.deleteAppointment(appointmentId));
    },
    [runRemoteSync, updateState],
  );

  const updateAppointmentStatus = useCallback(
    (appointmentId: string, status: AppointmentStatus, clinicalVisitNote?: string) => {
      const current = stateRef.current;
      const target = current.appointments.find((a) => a.id === appointmentId);
      if (!target) return;

      const nowLabel = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      const resolvedNote = clinicalVisitNote ?? target.clinicalVisitNote;

      let nurseCompletedVisits: { nurseId: string; completedVisits: number } | undefined;
      let updatedPeptide:
        | {
            peptideId: string;
            takenToday: boolean;
            lastTakenAt: string;
            vialRemainingPct: number;
          }
        | undefined;

      if (status === 'completed' && target.status !== 'completed') {
        if (target.nurseId) {
          const nurse = current.nurses.find((n) => n.id === target.nurseId);
          if (nurse) {
            nurseCompletedVisits = {
              nurseId: nurse.id,
              completedVisits: nurse.completedVisits + 1,
            };
          }
        }
        if (target.peptideName) {
          const client = current.clients.find((c) => c.id === target.clientId);
          const pep = client?.activePeptides.find(
            (p) => p.name.toLowerCase() === target.peptideName?.toLowerCase(),
          );
          if (pep) {
            updatedPeptide = {
              peptideId: pep.id,
              takenToday: true,
              lastTakenAt: `Nurse visit • ${nowLabel}`,
              vialRemainingPct: Math.max(5, pep.vialRemainingPct - 3),
            };
          }
        }
      }

      let appendedNurseLog: ClientProgramLog | undefined;
      if (status === 'completed') {
        const todayISO = toISODate();
        const enrollment =
          current.enrollments.find((e) => e.id === target.enrollmentId) ??
          current.enrollments.find(
            (e) => e.clientId === target.clientId && e.status === 'active',
          );
        const version = enrollment
          ? current.programVersions.find((v) => v.id === enrollment.programVersionId)
          : undefined;
        if (enrollment && version) {
          const matchedBlock =
            version.blocks.find((b) => b.id === target.milestoneBlockId) ??
            version.blocks.find(
              (b) =>
                b.blockType === 'medication_protocol' &&
                target.peptideName &&
                b.payload.compoundName.toLowerCase() === target.peptideName.toLowerCase(),
            );
          if (matchedBlock) {
            const prog = getEnrollmentProgress(enrollment, version, todayISO);
            appendedNurseLog = {
              id: makeId('log'),
              clientId: target.clientId,
              enrollmentId: enrollment.id,
              blockId: matchedBlock.id,
              blockType: matchedBlock.blockType,
              pillar: matchedBlock.pillar,
              logDate: todayISO,
              programDay: prog.programDay,
              status: 'completed',
              entry: {
                takenAt: nowLabel,
                administeredBy: 'nurse',
                appointmentId: target.id,
                note: resolvedNote,
              },
              loggedBy: 'nurse',
              loggedAt: new Date().toISOString(),
            };
          }
        }
      }

      updateState((prev) => {
        const nextAppointments = prev.appointments.map((appt) =>
          appt.id === appointmentId
            ? {
                ...appt,
                status,
                clinicalVisitNote: resolvedNote,
              }
            : appt,
        );

        const nextNurses = nurseCompletedVisits
          ? prev.nurses.map((n) =>
              n.id === nurseCompletedVisits.nurseId
                ? { ...n, completedVisits: nurseCompletedVisits.completedVisits }
                : n,
            )
          : prev.nurses;

        const nextClients = updatedPeptide
          ? prev.clients.map((client) => {
              if (client.id !== target.clientId) return client;
              return {
                ...client,
                activePeptides: client.activePeptides.map((pep) =>
                  pep.id === updatedPeptide.peptideId
                    ? {
                        ...pep,
                        takenToday: updatedPeptide.takenToday,
                        lastTakenAt: updatedPeptide.lastTakenAt,
                        vialRemainingPct: updatedPeptide.vialRemainingPct,
                      }
                    : pep,
                ),
              };
            })
          : prev.clients;

        return {
          ...prev,
          appointments: nextAppointments,
          nurses: nextNurses,
          clients: nextClients,
          programLogs: appendedNurseLog
            ? [...prev.programLogs, appendedNurseLog]
            : prev.programLogs,
        };
      });

      runRemoteSync('updateAppointmentStatus', () =>
        SupabaseRepository.updateAppointmentStatus({
          appointmentId,
          status,
          clinicalVisitNote: resolvedNote,
          nurseCompletedVisits,
          updatedPeptide,
          appendedNurseLog,
        }),
      );
    },
    [runRemoteSync, updateState],
  );

  const addNurse = useCallback(
    (payload: NewNursePayload): NurseProfile => {
      const created: NurseProfile = {
        id: makeId('nurse'),
        fullName: payload.fullName.trim(),
        credentials: payload.credentials.trim() || 'RN',
        specialty: payload.specialty.trim() || 'Mobile Peptide Injections',
        serviceArea: payload.serviceArea.trim() || 'Metro Area',
        rating: 5.0,
        completedVisits: 0,
        available: true,
        bio: payload.bio.trim() || 'Concierge mobile nurse on Sir Larry’s care team.',
      };

      updateState((prev) => ({
        ...prev,
        nurses: [created, ...prev.nurses],
      }));

      runRemoteSync('addNurse', () => SupabaseRepository.addNurse(created));

      return created;
    },
    [runRemoteSync, updateState],
  );

  const toggleNurseAvailability = useCallback(
    (nurseId: string) => {
      const nurse = stateRef.current.nurses.find((n) => n.id === nurseId);
      if (!nurse) return;
      const nextAvailable = !nurse.available;

      updateState((prev) => ({
        ...prev,
        nurses: prev.nurses.map((n) => (n.id === nurseId ? { ...n, available: nextAvailable } : n)),
      }));

      runRemoteSync('toggleNurseAvailability', () =>
        SupabaseRepository.toggleNurseAvailability(nurseId, nextAvailable),
      );
    },
    [runRemoteSync, updateState],
  );

  const updateNurse = useCallback(
    (nurseId: string, patch: UpdateNursePayload) => {
      const existing = stateRef.current.nurses.find((n) => n.id === nurseId);
      if (!existing) return;

      const updated: NurseProfile = {
        ...existing,
        fullName: patch.fullName !== undefined ? patch.fullName.trim() : existing.fullName,
        credentials:
          patch.credentials !== undefined ? patch.credentials.trim() : existing.credentials,
        specialty: patch.specialty !== undefined ? patch.specialty.trim() : existing.specialty,
        serviceArea:
          patch.serviceArea !== undefined ? patch.serviceArea.trim() : existing.serviceArea,
        bio: patch.bio !== undefined ? patch.bio.trim() : existing.bio,
        available: patch.available ?? existing.available,
      };

      updateState((prev) => ({
        ...prev,
        nurses: prev.nurses.map((n) => (n.id === nurseId ? updated : n)),
        appointments:
          patch.fullName !== undefined
            ? prev.appointments.map((a) =>
                a.nurseId === nurseId ? { ...a, nurseName: updated.fullName } : a,
              )
            : prev.appointments,
      }));

      runRemoteSync('updateNurse', () => SupabaseRepository.updateNurse(updated));
    },
    [runRemoteSync, updateState],
  );

  const deleteNurse = useCallback(
    (nurseId: string) => {
      updateState((prev) => {
        const nextNurses = prev.nurses.filter((n) => n.id !== nurseId);
        const nextActiveNurseId =
          prev.activeNurseId === nurseId ? (nextNurses[0]?.id ?? '') : prev.activeNurseId;
        return {
          ...prev,
          activeNurseId: nextActiveNurseId,
          nurses: nextNurses,
          appointments: prev.appointments.map((a) =>
            a.nurseId === nurseId ? { ...a, nurseId: undefined, nurseName: undefined } : a,
          ),
        };
      });

      runRemoteSync('deleteNurse', () => SupabaseRepository.deleteNurse(nurseId));
    },
    [runRemoteSync, updateState],
  );

  const createQualificationFlow = useCallback(
    (payload: CreateQualificationFlowPayload): QualificationFlow => {
      const nowISO = new Date().toISOString();
      const baseSlug = slugifyFlowTitle(payload.title);
      const existingSlugs = new Set(stateRef.current.qualificationFlows.map((f) => f.slug));
      const slug = existingSlugs.has(baseSlug)
        ? `${baseSlug}-${Math.random().toString(36).slice(2, 5)}`
        : baseSlug;

      const defaultSteps: QualificationStep[] =
        payload.steps && payload.steps.length > 0
          ? payload.steps
          : [
              {
                id: makeId('qstep'),
                type: 'single_choice',
                sectionLabel: 'YOUR GOAL',
                title: 'What is your primary outcome for this program?',
                subtitle: 'Choose the focus that matters most to you right now.',
                required: true,
                autoAdvance: true,
                mapsToField: 'primaryGoals',
                options: [
                  { id: 'opt-1', label: 'Primary clinical optimization' },
                  { id: 'opt-2', label: 'Long-term preventive longevity' },
                  { id: 'opt-3', label: 'Not sure yet — guide me' },
                ],
              },
              {
                id: makeId('qstep'),
                type: 'text_input',
                sectionLabel: 'CLINICAL HISTORY',
                title: 'List any current medications, supplements, or allergies',
                required: true,
                mapsToField: 'currentMedications',
                textConfig: {
                  placeholder: 'List current prescriptions or tap None…',
                  multiline: true,
                  quickChips: ['None', 'Daily vitamins only'],
                  fieldRole: 'medications',
                },
              },
              {
                id: makeId('qstep'),
                type: 'contact_capture',
                sectionLabel: 'YOUR PROFILE',
                title: 'Where should Sir Larry send your clinical review?',
                subtitle: 'Used solely to create your private NovaLife patient file.',
                required: true,
              },
              {
                id: makeId('qstep'),
                type: 'consent_review',
                sectionLabel: 'CONFIRMATION',
                title: 'Confirm accuracy & telehealth review',
                subtitle:
                  'I confirm my answers are accurate and consent to review by Sir Larry’s medical team.',
                required: true,
              },
            ];

      const created: QualificationFlow = {
        id: makeId('qflow'),
        slug,
        title: payload.title.trim(),
        subtitle:
          payload.subtitle?.trim() ||
          'Custom clinical qualification & onboarding assessment.',
        category: payload.category,
        status: 'published',
        estimatedMinutes: Math.max(1, payload.estimatedMinutes ?? 3),
        accentColor: payload.accentColor || '#10281E',
        heroEyebrow: payload.heroEyebrow?.trim() || 'PRIVATE CLINICAL QUALIFICATION',
        heroHeadline: payload.heroHeadline?.trim() || `Get qualified for ${payload.title.trim()}.`,
        heroBody:
          payload.heroBody?.trim() ||
          'Answer a few private clinical questions so Sir Larry can evaluate eligibility and craft your personalized protocol.',
        heroBadges:
          payload.heroBadges && payload.heroBadges.length > 0
            ? payload.heroBadges
            : [`~${Math.max(1, payload.estimatedMinutes ?? 3)} min intake`, 'Clinician-reviewed', '100% private'],
        linkedProgramIds: payload.linkedProgramIds ?? [],
        linkedMedications: payload.linkedMedications ?? [],
        defaultRecommendedProgramId: payload.defaultRecommendedProgramId,
        disqualificationHeadline: 'Safety first — live clinician consultation required',
        disqualificationMessage:
          'Based on your clinical screening answers, Sir Larry will personally review your file to discuss safe alternative protocols.',
        completionHeadline: 'You’re pre-qualified for clinician review',
        completionBody:
          'Sir Larry’s medical team has received your assessment and will unlock your personalized protocol once reviewed.',
        steps: defaultSteps,
        createdAt: nowISO,
        updatedAt: nowISO,
      };

      updateState((prev) => ({
        ...prev,
        qualificationFlows: [created, ...prev.qualificationFlows],
      }));

      runRemoteSync('createQualificationFlow', () =>
        SupabaseRepository.upsertQualificationFlow(created),
      );

      return created;
    },
    [runRemoteSync, updateState],
  );

  const updateQualificationFlow = useCallback(
    (flowId: string, patch: Partial<Omit<QualificationFlow, 'id' | 'createdAt'>>) => {
      const existing = stateRef.current.qualificationFlows.find((f) => f.id === flowId);
      if (!existing) return;

      const updated: QualificationFlow = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
      };

      updateState((prev) => ({
        ...prev,
        qualificationFlows: prev.qualificationFlows.map((f) => (f.id === flowId ? updated : f)),
      }));

      runRemoteSync('updateQualificationFlow', () =>
        SupabaseRepository.upsertQualificationFlow(updated),
      );
    },
    [runRemoteSync, updateState],
  );

  const duplicateQualificationFlow = useCallback(
    (flowId: string): QualificationFlow | null => {
      const source = stateRef.current.qualificationFlows.find((f) => f.id === flowId);
      if (!source) return null;

      const nowISO = new Date().toISOString();
      const copyTitle = `${source.title} (Copy)`;
      const copy: QualificationFlow = {
        ...source,
        id: makeId('qflow'),
        slug: `${slugifyFlowTitle(source.slug)}-${Math.random().toString(36).slice(2, 5)}`,
        title: copyTitle,
        status: 'draft' as QualificationFlowStatus,
        steps: source.steps.map((s) => ({
          ...s,
          options: s.options ? s.options.map((o) => ({ ...o })) : undefined,
        })),
        createdAt: nowISO,
        updatedAt: nowISO,
      };

      updateState((prev) => ({
        ...prev,
        qualificationFlows: [copy, ...prev.qualificationFlows],
      }));

      runRemoteSync('duplicateQualificationFlow', () =>
        SupabaseRepository.upsertQualificationFlow(copy),
      );

      return copy;
    },
    [runRemoteSync, updateState],
  );

  const deleteQualificationFlow = useCallback(
    (flowId: string) => {
      updateState((prev) => ({
        ...prev,
        qualificationFlows: prev.qualificationFlows.filter((f) => f.id !== flowId),
        qualificationInvites: prev.qualificationInvites.filter((inv) => inv.flowId !== flowId),
      }));

      runRemoteSync('deleteQualificationFlow', () =>
        SupabaseRepository.deleteQualificationFlow(flowId),
      );
    },
    [runRemoteSync, updateState],
  );

  const createQualificationInvite = useCallback(
    (payload: CreateQualificationInvitePayload): QualificationInvite => {
      const flow = stateRef.current.qualificationFlows.find((f) => f.id === payload.flowId);
      const token =
        payload.customToken?.trim().toUpperCase() ||
        generateInviteToken(flow?.slug ?? 'NOVA');

      const invite: QualificationInvite = {
        id: makeId('qinv'),
        token,
        flowId: payload.flowId,
        programId: payload.programId ?? flow?.defaultRecommendedProgramId,
        recipientName: payload.recipientName?.trim() || undefined,
        recipientEmail: payload.recipientEmail?.trim() || undefined,
        recipientPhone: payload.recipientPhone?.trim() || undefined,
        personalNote: payload.personalNote?.trim() || undefined,
        status: 'sent',
        createdAt: new Date().toISOString(),
      };

      updateState((prev) => ({
        ...prev,
        qualificationInvites: [invite, ...prev.qualificationInvites],
      }));

      runRemoteSync('createQualificationInvite', () =>
        SupabaseRepository.upsertQualificationInvite(invite),
      );

      return invite;
    },
    [runRemoteSync, updateState],
  );

  const markQualificationInviteOpened = useCallback(
    (inviteId: string) => {
      const existing = stateRef.current.qualificationInvites.find((i) => i.id === inviteId);
      if (!existing || existing.status !== 'sent') return;

      const updated: QualificationInvite = {
        ...existing,
        status: 'opened',
      };

      updateState((prev) => ({
        ...prev,
        qualificationInvites: prev.qualificationInvites.map((i) =>
          i.id === inviteId ? updated : i,
        ),
      }));

      runRemoteSync('markQualificationInviteOpened', () =>
        SupabaseRepository.upsertQualificationInvite(updated),
      );
    },
    [runRemoteSync, updateState],
  );

  const deleteQualificationInvite = useCallback(
    (inviteId: string) => {
      updateState((prev) => ({
        ...prev,
        qualificationInvites: prev.qualificationInvites.filter((i) => i.id !== inviteId),
      }));

      runRemoteSync('deleteQualificationInvite', () =>
        SupabaseRepository.deleteQualificationInvite(inviteId),
      );
    },
    [runRemoteSync, updateState],
  );

  const submitStructuredQualification = useCallback(
    (payload: SubmitStructuredQualificationPayload): ClientProfile | null => {
      const current = stateRef.current;
      const flow = current.qualificationFlows.find((f) => f.id === payload.flowId);
      if (!flow) return null;

      const evaluated = evaluateQualificationSubmission({
        flow,
        answers: payload.answers,
        inviteToken: payload.inviteToken,
        programOverrideId: payload.programOverrideId,
      });

      const today = new Date().toISOString().slice(0, 10);
      const nowISO = new Date().toISOString();

      const activeAuthUserId = payload.authUserId ?? authSessionRef.current?.user?.id;
      const activeProfile = userProfileRef.current;

      const existingTargetClient =
        (payload.existingClientId
          ? current.clients.find((c) => c.id === payload.existingClientId)
          : undefined) ??
        (activeAuthUserId
          ? resolveClientForAuthUser(current.clients, {
              userId: activeAuthUserId,
              email: evaluated.contact.email || authSessionRef.current?.user?.email,
              profile: activeProfile,
            })
          : undefined);

      const fullName =
        evaluated.contact.fullName.trim() ||
        existingTargetClient?.fullName ||
        activeProfile?.fullName ||
        'Prospective Client';
      const email =
        evaluated.contact.email.trim().toLowerCase() ||
        existingTargetClient?.email ||
        authSessionRef.current?.user?.email ||
        `${fullName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@novalife.client`;

      const flagSummary =
        evaluated.structured.clinicalFlags.length > 0
          ? ` · ${evaluated.structured.clinicalFlags.length} clinical flag${
              evaluated.structured.clinicalFlags.length === 1 ? '' : 's'
            } to review`
          : '';

      const targetId = existingTargetClient?.id ?? payload.existingClientId ?? makeId('client');
      const alreadyExistsRemotely = Boolean(existingTargetClient || payload.existingClientId);

      const clientRecord: ClientProfile = {
        id: targetId,
        authUserId: activeAuthUserId ?? existingTargetClient?.authUserId,
        fullName,
        email,
        phone: evaluated.contact.phone.trim() || existingTargetClient?.phone || '',
        location:
          evaluated.contact.location.trim() ||
          existingTargetClient?.location ||
          'Metro Concierge Area',
        occupation:
          evaluated.contact.occupation.trim() ||
          existingTargetClient?.occupation ||
          'Private Client',
        status: existingTargetClient?.status ?? 'pending_review',
        intake: {
          ...(existingTargetClient?.intake ?? {}),
          inviteCode: payload.inviteToken || flow.slug.toUpperCase(),
          primaryGoals: evaluated.legacyBridge.primaryGoals,
          scheduleStyle: evaluated.legacyBridge.scheduleStyle,
          allergies: evaluated.legacyBridge.allergies,
          currentMedications: evaluated.legacyBridge.currentMedications,
          preferHomeNurse: evaluated.legacyBridge.preferHomeNurse,
          notes: evaluated.legacyBridge.notes,
          submittedAt: today,
          structuredQualification: evaluated.structured,
        },
        onboardingSteps:
          existingTargetClient?.onboardingSteps && existingTargetClient.onboardingSteps.length > 0
            ? existingTargetClient.onboardingSteps
            : createDefaultOnboardingSteps(),
        activePeptides: existingTargetClient?.activePeptides ?? [],
        assignedProgramIds: existingTargetClient?.assignedProgramIds ?? [],
        providerNote: `Completed "${flow.title}" qualification${flagSummary}. Awaiting Sir Larry review.`,
        joinedAt: existingTargetClient?.joinedAt ?? today,
      };

      const targetInvite = payload.inviteId
        ? current.qualificationInvites.find((i) => i.id === payload.inviteId)
        : undefined;
      const completedInvite: QualificationInvite | undefined = targetInvite
        ? {
            ...targetInvite,
            status: 'completed',
            clientId: clientRecord.id,
            completedAt: nowISO,
          }
        : undefined;

      updateState((prev) => {
        const existsInList = prev.clients.some((c) => c.id === clientRecord.id);
        return {
          ...prev,
          activeClientId: clientRecord.id,
          clients: existsInList
            ? prev.clients.map((c) => (c.id === clientRecord.id ? clientRecord : c))
            : [clientRecord, ...prev.clients],
          qualificationInvites: completedInvite
            ? prev.qualificationInvites.map((inv) =>
                inv.id === completedInvite.id ? completedInvite : inv,
              )
            : prev.qualificationInvites,
        };
      });

      runRemoteSync('submitStructuredQualification', async () => {
        if (alreadyExistsRemotely) {
          await SupabaseRepository.updateClient(clientRecord);
        } else {
          await SupabaseRepository.createClientWithSteps(clientRecord);
        }
        if (completedInvite) {
          await SupabaseRepository.upsertQualificationInvite(completedInvite);
        }
      });

      return clientRecord;
    },
    [runRemoteSync, updateState],
  );

  const submitProgramQualification = useCallback(
    (
      payload: SubmitProgramQualificationPayload,
    ): { submission: ProgramQualificationSubmission; enrolled: boolean } | null => {
      const current = stateRef.current;
      const client = current.clients.find((c) => c.id === payload.clientId);
      const program = current.programs.find((p) => p.id === payload.programId);
      const flow = current.qualificationFlows.find((f) => f.id === payload.flowId);
      if (!client || !program || !flow) return null;

      const evaluated = evaluateQualificationSubmission({
        flow,
        answers: payload.answers,
        programOverrideId: program.id,
      });

      const submission: ProgramQualificationSubmission = {
        programId: program.id,
        flowId: flow.id,
        flowTitle: flow.title,
        submittedAt: new Date().toISOString(),
        eligibilityResult: evaluated.structured.eligibilityResult,
        clinicalFlags: evaluated.structured.clinicalFlags,
        answeredSummary: evaluated.structured.answeredSummary,
        biometrics: evaluated.structured.biometrics,
      };

      const updatedClient: ClientProfile = {
        ...client,
        intake: {
          ...client.intake,
          programQualifications: {
            ...(client.intake.programQualifications ?? {}),
            [program.id]: submission,
          },
        },
      };

      updateState((prev) => ({
        ...prev,
        clients: prev.clients.map((item) =>
          item.id === client.id ? updatedClient : item,
        ),
      }));

      runRemoteSync('submitProgramQualification', () =>
        SupabaseRepository.updateClient(updatedClient),
      );

      const enrolled = evaluated.structured.eligibilityResult === 'qualified';
      if (enrolled) {
        assignProgramToClient(client.id, program.id);
      }

      return { submission, enrolled };
    },
    [assignProgramToClient, runRemoteSync, updateState],
  );

  const getOrCreateMessageThread = useCallback(
    (payload: {
      kind: MessageThreadKind;
      clientId: string;
      nurseId?: string;
      appointmentId?: string;
      subject?: string;
    }): MessageThread => {
      const nowIso = new Date().toISOString();
      const resolved = resolveOrCreateThread(stateRef.current.messageThreads, {
        ...payload,
        nowIso,
      });

      if (resolved.created || resolved.threads !== stateRef.current.messageThreads) {
        updateState((prev) => {
          const latest = resolveOrCreateThread(prev.messageThreads, { ...payload, nowIso });
          return {
            ...prev,
            messageThreads: latest.threads,
          };
        });
        runRemoteSync('upsertMessageThread', () =>
          SupabaseRepository.upsertMessageThread(resolved.thread),
        );
      }

      return resolved.thread;
    },
    [runRemoteSync, updateState],
  );

  const sendMessage = useCallback(
    (payload: {
      threadId: string;
      body: string;
      senderRole: MessageParticipantRole;
      senderId: string;
      senderName: string;
      appointmentId?: string;
      clientMessageId?: string;
    }): ChatMessage | null => {
      const trimmed = payload.body.trim();
      if (!trimmed) return null;

      const nowIso = new Date().toISOString();
      const message: ChatMessage = {
        id: makeId('msg'),
        threadId: payload.threadId,
        senderRole: payload.senderRole,
        senderId: payload.senderId,
        senderName: payload.senderName,
        body: trimmed,
        appointmentId: payload.appointmentId,
        clientMessageId: payload.clientMessageId ?? makeId('cmsg'),
        createdAt: nowIso,
      };

      const readState: ThreadReadState = {
        threadId: payload.threadId,
        readerRole: payload.senderRole,
        readerId: payload.senderId,
        lastReadAt: nowIso,
      };

      let didInsert = false;
      updateState((prev) => {
        const reconciled = reconcileIncomingMessage(
          { threads: prev.messageThreads, messages: prev.messages },
          message,
        );
        if (!reconciled.inserted) return prev;
        didInsert = true;
        return {
          ...prev,
          messageThreads: reconciled.threads,
          messages: reconciled.messages,
          threadReadStates: upsertReadState(prev.threadReadStates, readState),
        };
      });

      if (didInsert) {
        const thread = stateRef.current.messageThreads.find((t) => t.id === payload.threadId);
        runRemoteSync('sendMessage', async () => {
          if (thread) {
            await SupabaseRepository.upsertMessageThread(thread);
          }
          await SupabaseRepository.insertMessage(message);
          await SupabaseRepository.upsertThreadReadState(readState);
        });
        return message;
      }

      return null;
    },
    [runRemoteSync, updateState],
  );

  const markThreadRead = useCallback(
    (payload: {
      threadId: string;
      readerRole: MessageParticipantRole;
      readerId: string;
    }) => {
      const readState: ThreadReadState = {
        threadId: payload.threadId,
        readerRole: payload.readerRole,
        readerId: payload.readerId,
        lastReadAt: new Date().toISOString(),
      };
      updateState((prev) => ({
        ...prev,
        threadReadStates: upsertReadState(prev.threadReadStates, readState),
      }));
      runRemoteSync('markThreadRead', () =>
        SupabaseRepository.upsertThreadReadState(readState),
      );
    },
    [runRemoteSync, updateState],
  );

  const activeClient = useMemo(
    () =>
      state.clients.find((c) => c.id === state.activeClientId) ??
      state.clients[0] ??
      EMPTY_CLIENT_FALLBACK,
    [state.clients, state.activeClientId],
  );

  const activeNurse = useMemo(
    () =>
      state.nurses.find((n) => n.id === state.activeNurseId) ??
      state.nurses[0] ??
      EMPTY_NURSE_FALLBACK,
    [state.nurses, state.activeNurseId],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      hydrated,
      welcomeCompleted,
      syncError,
      authSession,
      authUser: authSession?.user ?? null,
      userProfile,
      isAuthenticated: Boolean(authSession?.user),
      pendingVerificationEmail,
      passwordRecoveryActive,
      activeClient,
      activeNurse,
      completeWelcome,
      resetWelcome,
      clearPasswordRecovery,
      signUpAccount,
      signInAccount,
      signOutAccount,
      verifyEmailCode,
      resendVerificationEmail,
      sendPasswordResetEmail,
      updateAccountPassword,
      updateAccountProfile,
      handleAuthCallbackUrl,
      refreshFromSupabase,
      setRole,
      setActiveClientId,
      setActiveNurseId,
      resetDemoData,
      submitQualificationIntake,
      createClientByAdmin,
      approveClientQualification,
      updateClient,
      deleteClient,
      completeAllOnboardingSteps,
      toggleOnboardingStep,
      togglePeptideDoseToday,
      addClientPeptide,
      updateClientPeptide,
      deleteClientPeptide,
      refillClientPeptideVial,
      assignProgramToClient,
      unassignProgramFromClient,
      createProgramTemplate,
      updateProgramTemplate,
      duplicateProgramTemplate,
      deleteProgramTemplate,
      forkPublishedVersionToDraft,
      saveDraftVersion,
      publishDraftVersion,
      upsertEnrollmentOverride,
      removeEnrollmentOverride,
      logProgramBlockEvent,
      activatePeptideFromIntro,
      bookAppointment,
      updateAppointment,
      deleteAppointment,
      updateAppointmentStatus,
      addNurse,
      updateNurse,
      deleteNurse,
      toggleNurseAvailability,
      createQualificationFlow,
      updateQualificationFlow,
      duplicateQualificationFlow,
      deleteQualificationFlow,
      createQualificationInvite,
      markQualificationInviteOpened,
      deleteQualificationInvite,
      submitStructuredQualification,
      submitProgramQualification,
      getOrCreateMessageThread,
      sendMessage,
      markThreadRead,
    }),
    [
      state,
      hydrated,
      welcomeCompleted,
      syncError,
      authSession,
      userProfile,
      pendingVerificationEmail,
      passwordRecoveryActive,
      activeClient,
      activeNurse,
      completeWelcome,
      resetWelcome,
      clearPasswordRecovery,
      signUpAccount,
      signInAccount,
      signOutAccount,
      verifyEmailCode,
      resendVerificationEmail,
      sendPasswordResetEmail,
      updateAccountPassword,
      updateAccountProfile,
      handleAuthCallbackUrl,
      refreshFromSupabase,
      setRole,
      setActiveClientId,
      setActiveNurseId,
      resetDemoData,
      submitQualificationIntake,
      createClientByAdmin,
      approveClientQualification,
      updateClient,
      deleteClient,
      completeAllOnboardingSteps,
      toggleOnboardingStep,
      togglePeptideDoseToday,
      addClientPeptide,
      updateClientPeptide,
      deleteClientPeptide,
      refillClientPeptideVial,
      assignProgramToClient,
      unassignProgramFromClient,
      createProgramTemplate,
      updateProgramTemplate,
      duplicateProgramTemplate,
      deleteProgramTemplate,
      forkPublishedVersionToDraft,
      saveDraftVersion,
      publishDraftVersion,
      upsertEnrollmentOverride,
      removeEnrollmentOverride,
      logProgramBlockEvent,
      activatePeptideFromIntro,
      bookAppointment,
      updateAppointment,
      deleteAppointment,
      updateAppointmentStatus,
      addNurse,
      updateNurse,
      deleteNurse,
      toggleNurseAvailability,
      createQualificationFlow,
      updateQualificationFlow,
      duplicateQualificationFlow,
      deleteQualificationFlow,
      createQualificationInvite,
      markQualificationInviteOpened,
      deleteQualificationInvite,
      submitStructuredQualification,
      submitProgramQualification,
      getOrCreateMessageThread,
      sendMessage,
      markThreadRead,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
