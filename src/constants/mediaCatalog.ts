import type { ImageSource } from 'expo-image';

import type { ProgramBlock } from '@/types/domain';

export const EditorialMedia = {
  portraits: {
    sirLarry: require('../../assets/images/editorial/portrait-sir-larry.jpg') as ImageSource,
    nurseMaya: require('../../assets/images/editorial/portrait-nurse-maya.jpg') as ImageSource,
    nurseJordan: require('../../assets/images/editorial/portrait-nurse-jordan.jpg') as ImageSource,
    nurseClaire: require('../../assets/images/editorial/portrait-nurse-claire.jpg') as ImageSource,
    clientMarcus: require('../../assets/images/editorial/portrait-client-marcus.jpg') as ImageSource,
    clientElena: require('../../assets/images/editorial/portrait-client-elena.jpg') as ImageSource,
    clientDaniel: require('../../assets/images/editorial/portrait-client-daniel.jpg') as ImageSource,
  },
  briefings: {
    sirLarryStudy: require('../../assets/images/editorial/briefing-sir-larry.jpg') as ImageSource,
  },
  programs: {
    executive: require('../../assets/images/editorial/prog-executive.jpg') as ImageSource,
    sleep: require('../../assets/images/editorial/prog-sleep.jpg') as ImageSource,
    metabolic: require('../../assets/images/editorial/prog-metabolic.jpg') as ImageSource,
    joint: require('../../assets/images/editorial/prog-joint.jpg') as ImageSource,
    jetlag: require('../../assets/images/editorial/prog-jetlag.jpg') as ImageSource,
    foundation: require('../../assets/images/editorial/prog-foundation.jpg') as ImageSource,
  },
  rituals: {
    morningLight: require('../../assets/images/editorial/ritual-morning-light.jpg') as ImageSource,
    amberVial: require('../../assets/images/editorial/ritual-amber-vial.jpg') as ImageSource,
    executiveMeal: require('../../assets/images/editorial/prog-metabolic.jpg') as ImageSource,
    sleepCalm: require('../../assets/images/editorial/prog-sleep.jpg') as ImageSource,
    mobilityStudio: require('../../assets/images/editorial/prog-joint.jpg') as ImageSource,
  },
} as const;

export function getSirLarryPortrait(): ImageSource {
  return EditorialMedia.portraits.sirLarry;
}

export function getSirLarryBriefingStill(): ImageSource {
  return EditorialMedia.briefings.sirLarryStudy;
}

export function getNursePortrait(nurseId?: string | null, nurseName?: string | null): ImageSource {
  const key = (nurseId ?? '').toLowerCase();
  const name = (nurseName ?? '').toLowerCase();

  if (key.includes('jordan') || name.includes('jordan')) {
    return EditorialMedia.portraits.nurseJordan;
  }
  if (key.includes('claire') || name.includes('claire')) {
    return EditorialMedia.portraits.nurseClaire;
  }
  if (key.includes('larry') || name.includes('larry')) {
    return EditorialMedia.portraits.sirLarry;
  }
  return EditorialMedia.portraits.nurseMaya;
}

export function getClientPortrait(clientId?: string | null, fullName?: string | null): ImageSource {
  const key = (clientId ?? '').toLowerCase();
  const name = (fullName ?? '').toLowerCase();

  if (key.includes('elena') || name.includes('elena')) {
    return EditorialMedia.portraits.clientElena;
  }
  if (key.includes('daniel') || name.includes('daniel')) {
    return EditorialMedia.portraits.clientDaniel;
  }
  return EditorialMedia.portraits.clientMarcus;
}

export function getProgramCover(programId?: string | null, category?: string | null): ImageSource {
  switch (programId) {
    case 'prog-executive-lifestyle':
      return EditorialMedia.programs.executive;
    case 'prog-sleep-baseline':
      return EditorialMedia.programs.sleep;
    case 'prog-metabolic-reset':
      return EditorialMedia.programs.metabolic;
    case 'prog-joint-longevity':
      return EditorialMedia.programs.joint;
    case 'prog-jetlag-reset':
      return EditorialMedia.programs.jetlag;
    case 'prog-core-foundation':
      return EditorialMedia.programs.foundation;
    default: {
      const cat = (category ?? '').toLowerCase();
      if (cat.includes('sleep') || cat.includes('rest')) return EditorialMedia.programs.sleep;
      if (cat.includes('metabolic') || cat.includes('nutrition')) {
        return EditorialMedia.programs.metabolic;
      }
      if (cat.includes('joint') || cat.includes('mobility') || cat.includes('recovery')) {
        return EditorialMedia.programs.joint;
      }
      if (cat.includes('travel') || cat.includes('circadian')) {
        return EditorialMedia.programs.jetlag;
      }
      if (cat.includes('executive') || cat.includes('energy')) {
        return EditorialMedia.programs.executive;
      }
      return EditorialMedia.programs.foundation;
    }
  }
}

export function getQualificationCover(
  category?: string | null,
  defaultProgramId?: string | null,
): ImageSource {
  if (defaultProgramId) {
    return getProgramCover(defaultProgramId, category);
  }
  switch (category) {
    case 'glp1_weight_loss':
      return EditorialMedia.programs.metabolic;
    case 'sleep_recovery':
      return EditorialMedia.programs.sleep;
    case 'peptides':
      return EditorialMedia.programs.foundation;
    case 'hormone_optimization':
      return EditorialMedia.programs.joint;
    case 'longevity':
    case 'general':
    default:
      return EditorialMedia.programs.executive;
  }
}

export function getPeptideThumbnail(name?: string | null, category?: string | null): ImageSource {
  const combined = `${name ?? ''} ${category ?? ''}`.toLowerCase();
  if (combined.includes('sleep') || combined.includes('cjc') || combined.includes('ipamorelin')) {
    return EditorialMedia.programs.sleep;
  }
  if (combined.includes('nad') || combined.includes('energy') || combined.includes('focus')) {
    return EditorialMedia.programs.executive;
  }
  if (combined.includes('tirzepatide') || combined.includes('semaglutide') || combined.includes('metabolic')) {
    return EditorialMedia.programs.metabolic;
  }
  if (combined.includes('tb-500') || combined.includes('joint') || combined.includes('mobility')) {
    return EditorialMedia.programs.joint;
  }
  return EditorialMedia.rituals.amberVial;
}

export function getRitualThumbnail(block: ProgramBlock): ImageSource {
  switch (block.blockType) {
    case 'medication_protocol':
    case 'peptide_intro':
      return EditorialMedia.rituals.amberVial;
    case 'meal_prep_nutrition':
      return EditorialMedia.rituals.executiveMeal;
    case 'video_briefing':
      return EditorialMedia.briefings.sirLarryStudy;
    case 'nurse_or_lab_milestone':
      return EditorialMedia.portraits.nurseMaya;
    case 'daily_lifestyle_task': {
      const text = `${block.title} ${block.subtitle}`.toLowerCase();
      if (text.includes('sleep') || text.includes('evening') || text.includes('wind')) {
        return EditorialMedia.rituals.sleepCalm;
      }
      if (text.includes('mobility') || text.includes('stretch') || text.includes('walk')) {
        return EditorialMedia.rituals.mobilityStudio;
      }
      return EditorialMedia.rituals.morningLight;
    }
    case 'structured_checkin_log':
      return block.schedule.timeWindow === 'evening'
        ? EditorialMedia.rituals.sleepCalm
        : EditorialMedia.programs.executive;
    case 'resource_guide':
    default:
      return EditorialMedia.programs.foundation;
  }
}
