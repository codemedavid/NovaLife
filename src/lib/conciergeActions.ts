import * as Haptics from 'expo-haptics';
import { Alert, Linking, Platform } from 'react-native';

export interface CareContactInfo {
  id: string;
  name: string;
  roleLabel: string;
  phone: string;
  responseSla: string;
}

const CARE_CONTACTS: Record<string, CareContactInfo> = {
  'sir-larry': {
    id: 'sir-larry',
    name: 'Sir Larry Novales',
    roleLabel: 'CEO · Nutritionist, Dietitian & Trainer',
    phone: '+14155550101',
    responseSla: 'Typically responds within 30 min',
  },
  'nurse-maya': {
    id: 'nurse-maya',
    name: 'Maya Santos, RN',
    roleLabel: 'Concierge Lead RN · RN #894210',
    phone: '+14155550188',
    responseSla: 'On shift · responds in ~5 min',
  },
  'nurse-jordan': {
    id: 'nurse-jordan',
    name: 'Jordan Alvarez, RN',
    roleLabel: 'Metabolic & Labs RN · RN #912408',
    phone: '+14155550192',
    responseSla: 'On shift · responds in ~10 min',
  },
  'nurse-claire': {
    id: 'nurse-claire',
    name: 'Claire Bennett, NP',
    roleLabel: 'Clinical Onboarding NP · NP #742119',
    phone: '+14155550164',
    responseSla: 'Typically responds within 15 min',
  },
};

export function getCareContact(id?: string): CareContactInfo {
  if (id && CARE_CONTACTS[id]) return CARE_CONTACTS[id];
  return CARE_CONTACTS['sir-larry'];
}

export function triggerHaptic(kind: 'light' | 'selection' | 'success' = 'light') {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
  if (kind === 'selection') {
    void Haptics.selectionAsync();
  } else if (kind === 'success') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } else {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
}

export async function dialCareContact(contact: Pick<CareContactInfo, 'name' | 'phone'>) {
  triggerHaptic('light');
  const cleaned = contact.phone.replace(/[^+\d]/g, '');
  const telUrl = `tel:${cleaned}`;

  try {
    const supported = await Linking.canOpenURL(telUrl);
    if (supported) {
      await Linking.openURL(telUrl);
      return;
    }
  } catch {
    // Fall through to helpful concierge alert on simulators/web
  }

  Alert.alert(
    `Call ${contact.name}`,
    `Direct concierge line: ${contact.phone}\n\nCalling is supported on physical mobile devices.`,
  );
}

export async function openSmsContact(
  contact: Pick<CareContactInfo, 'name' | 'phone'>,
  prefillBody?: string,
) {
  triggerHaptic('light');
  const cleaned = contact.phone.replace(/[^+\d]/g, '');
  const sep = Platform.OS === 'ios' ? '&' : '?';
  const smsUrl = prefillBody
    ? `sms:${cleaned}${sep}body=${encodeURIComponent(prefillBody)}`
    : `sms:${cleaned}`;

  try {
    const supported = await Linking.canOpenURL(smsUrl);
    if (supported) {
      await Linking.openURL(smsUrl);
      return;
    }
  } catch {
    // Fall through
  }

  Alert.alert(`Text ${contact.name}`, `Concierge SMS: ${contact.phone}`);
}

export async function openMapsForLocation(locationLabel: string) {
  triggerHaptic('light');
  const query = encodeURIComponent(locationLabel);
  const url = Platform.select({
    ios: `http://maps.apple.com/?q=${query}`,
    android: `geo:0,0?q=${query}`,
    default: `https://www.google.com/maps/search/?api=1&query=${query}`,
  });

  if (!url) return;

  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Visit Location', locationLabel);
  }
}
