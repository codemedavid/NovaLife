import type { AppRole, ClientProfile, UserAccountProfile } from '@/types/domain';

export const MIN_PASSWORD_LENGTH = 6;

export type PasswordStrength = 'empty' | 'weak' | 'fair' | 'strong';

export interface ParsedAuthCallbackParams {
  accessToken?: string;
  refreshToken?: string;
  code?: string;
  tokenHash?: string;
  type?: string;
  error?: string;
  errorCode?: string;
  errorDescription?: string;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  if (email.length < 5 || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function validatePassword(password: string): string | null {
  if (!password) {
    return 'Please enter a password.';
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return null;
}

export function evaluatePasswordStrength(password: string): {
  level: PasswordStrength;
  label: string;
  score: number;
} {
  if (!password) {
    return { level: 'empty', label: '', score: 0 };
  }
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

  if (password.length < MIN_PASSWORD_LENGTH || score <= 1) {
    return { level: 'weak', label: 'Too short — use 6+ characters', score: 1 };
  }
  if (score === 2) {
    return { level: 'fair', label: 'Good password', score: 2 };
  }
  return { level: 'strong', label: 'Strong password', score: Math.min(4, score) };
}

export function validateSignUpInput(input: {
  fullName: string;
  email: string;
  password: string;
}): string | null {
  if (input.fullName.trim().length < 2) {
    return 'Please enter your full name.';
  }
  if (!isValidEmail(input.email)) {
    return 'Please enter a valid email address.';
  }
  return validatePassword(input.password);
}

export function validateSignInInput(input: {
  email: string;
  password: string;
}): string | null {
  if (!isValidEmail(input.email)) {
    return 'Please enter a valid email address.';
  }
  if (!input.password) {
    return 'Please enter your password.';
  }
  return null;
}

/**
 * Supabase Auth returns an obfuscated user object with an empty `identities` array
 * (and `session: null`) when `signUp()` is called for an email that already exists
 * while email confirmations are enabled.
 */
export function isObfuscatedExistingUserResponse(
  user: { identities?: unknown[] | null } | null | undefined,
  session: unknown,
): boolean {
  return Boolean(user && !session && Array.isArray(user.identities) && user.identities.length === 0);
}

export function formatAuthErrorMessage(rawMessage?: string | null, code?: string | null): string {
  const normalizedCode = (code ?? '').toLowerCase();
  const message = (rawMessage ?? '').trim();
  const lower = message.toLowerCase();

  if (
    normalizedCode === 'invalid_credentials' ||
    lower.includes('invalid login credentials')
  ) {
    return 'Incorrect email or password. Double-check your credentials or reset your password.';
  }
  if (
    normalizedCode === 'email_not_confirmed' ||
    lower.includes('email not confirmed')
  ) {
    return 'Please verify your email address first using the link or 6-digit code we sent you.';
  }
  if (
    normalizedCode === 'user_already_exists' ||
    normalizedCode === 'email_exists' ||
    lower.includes('user already registered') ||
    lower.includes('already been registered')
  ) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (
    normalizedCode === 'over_email_send_rate_limit' ||
    normalizedCode === 'over_request_rate_limit' ||
    lower.includes('rate limit') ||
    lower.includes('security purposes')
  ) {
    return 'Too many email requests right now. Please wait a minute before trying again.';
  }
  if (
    normalizedCode === 'weak_password' ||
    lower.includes('password should be at least')
  ) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (
    normalizedCode === 'otp_expired' ||
    lower.includes('token has expired') ||
    lower.includes('invalid token') ||
    lower.includes('otp')
  ) {
    return 'That verification code is invalid or expired. Request a new code and try again.';
  }
  if (lower.includes('network request failed') || lower.includes('failed to fetch')) {
    return 'Unable to reach NovaLife servers. Check your internet connection and try again.';
  }

  return message || 'Something went wrong while signing in. Please try again.';
}

function parseKeyValueSegment(segment: string): Record<string, string> {
  const result: Record<string, string> = {};
  const cleaned = segment.replace(/^[?#]/, '');
  if (!cleaned) return result;

  for (const part of cleaned.split('&')) {
    if (!part) continue;
    const eqIndex = part.indexOf('=');
    const rawKey = eqIndex === -1 ? part : part.slice(0, eqIndex);
    const rawVal = eqIndex === -1 ? '' : part.slice(eqIndex + 1);
    const key = decodeURIComponent(rawKey.replace(/\+/g, ' '));
    const value = decodeURIComponent(rawVal.replace(/\+/g, ' '));
    if (key) {
      result[key] = value;
    }
  }
  return result;
}

/**
 * Extracts Supabase Auth parameters from either query string (`?code=...&type=...`)
 * or URL hash fragment (`#access_token=...&refresh_token=...`), working identically
 * for native custom URL schemes (`novalife://auth/callback`) and web URLs.
 */
export function parseAuthCallbackUrl(url: string): ParsedAuthCallbackParams {
  if (!url || typeof url !== 'string') return {};

  const hashIdx = url.indexOf('#');
  const withoutHash = hashIdx === -1 ? url : url.slice(0, hashIdx);
  const hashPart = hashIdx === -1 ? '' : url.slice(hashIdx + 1);

  const queryIdx = withoutHash.indexOf('?');
  const queryPart = queryIdx === -1 ? '' : withoutHash.slice(queryIdx + 1);

  const merged = {
    ...parseKeyValueSegment(queryPart),
    ...parseKeyValueSegment(hashPart),
  };

  return {
    accessToken: merged.access_token || undefined,
    refreshToken: merged.refresh_token || undefined,
    code: merged.code || undefined,
    tokenHash: merged.token_hash || undefined,
    type: merged.type || undefined,
    error: merged.error || undefined,
    errorCode: merged.error_code || undefined,
    errorDescription: merged.error_description || undefined,
  };
}

export function hasAuthCallbackPayload(params: ParsedAuthCallbackParams): boolean {
  return Boolean(
    (params.accessToken && params.refreshToken) ||
      params.code ||
      (params.tokenHash && params.type) ||
      params.error ||
      params.errorDescription,
  );
}

/**
 * Resolves the matching ClientProfile for a signed-in user by checking:
 * 1. Explicit `profile.clientId`
 * 2. `client.authUserId === userId`
 * 3. Case-insensitive email match
 */
export function resolveClientForAuthUser(
  clients: ClientProfile[],
  params: {
    userId?: string | null;
    email?: string | null;
    profile?: UserAccountProfile | null;
  },
): ClientProfile | undefined {
  if (params.profile?.clientId) {
    const byProfileId = clients.find((c) => c.id === params.profile?.clientId);
    if (byProfileId) return byProfileId;
  }
  if (params.userId) {
    const byAuthId = clients.find((c) => c.authUserId === params.userId);
    if (byAuthId) return byAuthId;
  }
  if (params.email) {
    const targetEmail = normalizeEmail(params.email);
    const byEmail = clients.find((c) => normalizeEmail(c.email) === targetEmail);
    if (byEmail) return byEmail;
  }
  return undefined;
}

export function getHomeRouteForRole(role: AppRole): '/(client)' | '/(provider)' | '/(nurse)' {
  if (role === 'provider') return '/(provider)';
  if (role === 'nurse') return '/(nurse)';
  return '/(client)';
}

/**
 * Picks the best-matching published QualificationFlow for focus goals selected on Welcome Step 1.
 */
export function pickRecommendedFlowIdForGoals(
  goals: string[],
  availableFlowIds: string[],
): string | undefined {
  const joined = goals.join(' ').toLowerCase();
  const has = (id: string) => availableFlowIds.includes(id);

  if ((joined.includes('metabolic') || joined.includes('weight')) && has('flow-glp1-weight-loss')) {
    return 'flow-glp1-weight-loss';
  }
  if (joined.includes('sleep') && !joined.includes('energy') && has('flow-sleep-longevity')) {
    return 'flow-sleep-longevity';
  }
  if (
    (joined.includes('energy') ||
      joined.includes('repair') ||
      joined.includes('longevity') ||
      joined.includes('travel')) &&
    has('flow-executive-peptides')
  ) {
    return 'flow-executive-peptides';
  }
  return undefined;
}
