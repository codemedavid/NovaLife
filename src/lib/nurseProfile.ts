import type {
  Appointment,
  AppointmentType,
  ClientProfile,
  NurseProfile,
} from '@/types/domain';

export interface NurseSlotOption {
  id: string;
  dateLabel: string;
  timeSlot: string;
}

export interface NurseAreaFit {
  status: 'in_area' | 'telehealth_only' | 'out_of_area' | 'unknown';
  clientArea: string;
  inPersonAreas: string;
  headline: string;
  detail: string;
}

export interface NurseProtocolFit {
  matched: boolean;
  summary: string | null;
  suggestedType: AppointmentType;
}

export interface NurseContinuity {
  completedCount: number;
  lastCompletedDate?: string;
  nextUpcoming?: Appointment;
  pillLabel: string | null;
}

export interface NurseDecisionContext {
  verificationLabel: string;
  areaFit: NurseAreaFit;
  protocolFit: NurseProtocolFit;
  continuity: NurseContinuity;
  nextSlots: NurseSlotOption[];
  visitDurationMinutes: number;
  visitIncludes: string[];
}

const DEFAULT_VISIT_INCLUDES = [
  'Cold-chain check (2–8 °C) & dosage verification',
  'Sterile kit, site rotation & sharps disposal',
  'Vitals & tolerance note synced to Sir Larry’s chart',
];

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\s+]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function extractClientArea(location: string): string {
  const firstSegment = location.split(/\s*[•,]\s*/)[0]?.trim() ?? '';
  return firstSegment;
}

function splitAreaZones(serviceArea: string): string[] {
  return serviceArea
    .split(/\s*(?:,|&|\/|·|•)\s*/)
    .map((zone) => zone.trim())
    .filter(Boolean);
}

export function getCredentialVerificationLabel(nurse: NurseProfile): string {
  const isNP = /\b(NP|APRN|FNP-C)\b/i.test(`${nurse.fullName} ${nurse.credentials}`);
  const role = isNP ? 'NP' : 'RN';
  if (nurse.licenseNumber) {
    return `Verified ${nurse.licenseNumber}`;
  }
  return `Board-verified ${role}`;
}

export function evaluateAreaFit(nurse: NurseProfile, client: ClientProfile): NurseAreaFit {
  const clientArea = extractClientArea(client.location);
  const zones = splitAreaZones(nurse.serviceArea);
  const hasTelehealth = zones.some((z) => z.toLowerCase().includes('telehealth'));
  const inPersonZones = zones.filter((z) => !z.toLowerCase().includes('telehealth'));
  const inPersonAreas = inPersonZones.join(', ') || nurse.serviceArea;

  if (!clientArea) {
    return {
      status: 'unknown',
      clientArea: '',
      inPersonAreas,
      headline: `Covers ${nurse.serviceArea}`,
      detail: 'Confirm your preferred home, hotel, or office address during booking.',
    };
  }

  const normalizedClient = normalizeText(clientArea);
  const matchedZone = inPersonZones.find((zone) => {
    const normalizedZone = normalizeText(zone);
    if (normalizedZone.length < 3 || normalizedClient.length < 3) {
      return normalizedZone === normalizedClient;
    }
    return (
      normalizedZone.includes(normalizedClient) || normalizedClient.includes(normalizedZone)
    );
  });

  if (matchedZone) {
    return {
      status: 'in_area',
      clientArea,
      inPersonAreas,
      headline: `Covers ${clientArea}`,
      detail: `Your saved address is inside ${nurse.fullName.split(',')[0]}’s active dispatch zone.`,
    };
  }

  if (hasTelehealth) {
    return {
      status: 'telehealth_only',
      clientArea,
      inPersonAreas,
      headline: `Telehealth anywhere · In-person in ${inPersonAreas}`,
      detail: `Outside in-person coverage for ${clientArea}, or book a video session from anywhere.`,
    };
  }

  return {
    status: 'out_of_area',
    clientArea,
    inPersonAreas,
    headline: `Outside ${clientArea} coverage`,
    detail: `Covers ${nurse.serviceArea}. Still bookable for a hotel, office, or alternate address there.`,
  };
}

export function evaluateProtocolFit(
  nurse: NurseProfile,
  client: ClientProfile,
  areaFit: NurseAreaFit,
): NurseProtocolFit {
  const nurseText = normalizeText(`${nurse.specialty} ${nurse.credentials} ${nurse.bio}`);
  const nurseAdminPeptides = client.activePeptides.filter((p) => p.administeredBy === 'nurse');
  const primaryNursePeptide = nurseAdminPeptides[0];

  const defaultType: AppointmentType =
    areaFit.status === 'telehealth_only' ? 'telehealth_consult' : 'home_nurse_injection';

  if (
    client.status === 'approved_onboarding' &&
    /\b(onboarding|coaching|first|walkthrough|reconstitution)\b/.test(nurseText)
  ) {
    return {
      matched: true,
      summary: 'Matches your onboarding & first-dose coaching',
      suggestedType: defaultType,
    };
  }

  if (primaryNursePeptide) {
    const pepNorm = normalizeText(primaryNursePeptide.name);
    const matchesNad = pepNorm.includes('nad') && nurseText.includes('nad');
    const matchesGlp =
      /\b(glp|gip|semaglutide|tirzepatide|metabolic)\b/.test(pepNorm) &&
      /\b(glp|gip|metabolic)\b/.test(nurseText);
    const matchesGeneralPeptide =
      nurseText.includes('peptide injection') || nurseText.includes('home peptide');

    if (matchesNad || matchesGlp || matchesGeneralPeptide) {
      return {
        matched: true,
        summary: `Matches your ${primaryNursePeptide.name.replace(/\s*Clinical Protocol/i, '')} (${primaryNursePeptide.dosage}) visits`,
        suggestedType: defaultType,
      };
    }

    return {
      matched: false,
      summary: `Your active nurse dose is ${primaryNursePeptide.name.replace(/\s*Clinical Protocol/i, '')} (${primaryNursePeptide.dosage})`,
      suggestedType: defaultType,
    };
  }

  const hasMetabolicGoal = client.intake.primaryGoals.some((g) =>
    normalizeText(g).includes('metabolic'),
  );
  if (hasMetabolicGoal && /\b(glp|gip|metabolic|lab)\b/.test(nurseText)) {
    return {
      matched: true,
      summary: 'Aligned with your Metabolic Reset goal',
      suggestedType: defaultType,
    };
  }

  return {
    matched: false,
    summary: null,
    suggestedType: defaultType,
  };
}

export function evaluateContinuity(
  nurse: NurseProfile,
  client: ClientProfile,
  appointments: Appointment[],
): NurseContinuity {
  const shared = appointments.filter(
    (a) => a.clientId === client.id && a.nurseId === nurse.id && a.status !== 'cancelled',
  );
  const completed = shared.filter((a) => a.status === 'completed');
  const upcoming = shared.filter((a) => a.status === 'scheduled' || a.status === 'en_route');

  const nextUpcoming = upcoming[0];
  const lastCompletedDate = completed[0]?.dateLabel;

  let pillLabel: string | null = null;
  if (completed.length > 0) {
    pillLabel = `Visited you ${completed.length}×`;
  } else if (nextUpcoming) {
    const startTime = nextUpcoming.timeSlot.split('–')[0]?.trim() || nextUpcoming.timeSlot;
    pillLabel = `Booked ${nextUpcoming.dateLabel} · ${startTime}`;
  }

  return {
    completedCount: completed.length,
    lastCompletedDate,
    nextUpcoming,
    pillLabel,
  };
}

export function getNextOpenSlots(
  nurse: NurseProfile,
  appointments: Appointment[],
  datePresets: readonly string[],
  timePresets: readonly string[],
  limit = 3,
): NurseSlotOption[] {
  if (!nurse.available) {
    return [];
  }

  const bookedKeys = new Set(
    appointments
      .filter(
        (a) =>
          a.nurseId === nurse.id && (a.status === 'scheduled' || a.status === 'en_route'),
      )
      .map((a) => {
        const start = a.timeSlot.split('–')[0]?.trim().toLowerCase() ?? '';
        return `${a.dateLabel.trim().toLowerCase()}|${start}`;
      }),
  );

  const preferred =
    nurse.preferredTimeSlots && nurse.preferredTimeSlots.length > 0
      ? nurse.preferredTimeSlots
      : [...timePresets];

  const slots: NurseSlotOption[] = [];
  for (const dateLabel of datePresets) {
    for (const timeSlot of preferred) {
      const key = `${dateLabel.trim().toLowerCase()}|${timeSlot.trim().toLowerCase()}`;
      if (bookedKeys.has(key)) {
        continue;
      }
      slots.push({
        id: `${dateLabel}-${timeSlot}`,
        dateLabel,
        timeSlot,
      });
      if (slots.length >= limit) {
        return slots;
      }
    }
  }

  return slots;
}

export function buildNurseDecisionContext(
  nurse: NurseProfile,
  client: ClientProfile,
  appointments: Appointment[],
  datePresets: readonly string[],
  timePresets: readonly string[],
): NurseDecisionContext {
  const areaFit = evaluateAreaFit(nurse, client);
  const protocolFit = evaluateProtocolFit(nurse, client, areaFit);
  const continuity = evaluateContinuity(nurse, client, appointments);
  const nextSlots = getNextOpenSlots(nurse, appointments, datePresets, timePresets, 3);

  return {
    verificationLabel: getCredentialVerificationLabel(nurse),
    areaFit,
    protocolFit,
    continuity,
    nextSlots,
    visitDurationMinutes: nurse.visitDurationMinutes ?? 30,
    visitIncludes:
      nurse.visitIncludes && nurse.visitIncludes.length > 0
        ? nurse.visitIncludes
        : DEFAULT_VISIT_INCLUDES,
  };
}
