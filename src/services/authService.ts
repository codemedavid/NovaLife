import type { EmailOtpType, Session, User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

import {
  formatAuthErrorMessage,
  hasAuthCallbackPayload,
  isObfuscatedExistingUserResponse,
  normalizeEmail,
  parseAuthCallbackUrl,
  validatePassword,
  validateSignInInput,
  validateSignUpInput,
} from '@/engine/authEngine';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Tables } from '@/types/database';
import type { AppRole, UserAccountProfile } from '@/types/domain';

export interface SignUpPayload {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  location?: string;
  occupation?: string;
  onboardingGoals?: string[];
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  errorCode?: string;
  alreadyExists?: boolean;
  requiresEmailVerification?: boolean;
  session?: Session | null;
  user?: User | null;
  profile?: UserAccountProfile | null;
  clientId?: string | null;
}

export interface AuthCallbackResult {
  handled: boolean;
  ok: boolean;
  isPasswordRecovery?: boolean;
  error?: string;
  session?: Session | null;
}

function mapUserProfileRow(row: Tables<'user_profiles'>): UserAccountProfile {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role as AppRole,
    clientId: row.client_id ?? undefined,
    nurseId: row.nurse_id ?? undefined,
    onboardingGoals: row.onboarding_goals ?? [],
    createdAt: row.created_at,
  };
}

export function getAuthRedirectUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/auth/callback`;
  }
  return Linking.createURL('auth/callback');
}

export function buildFallbackProfileFromUser(user: User): UserAccountProfile {
  const meta = user.user_metadata ?? {};
  const appMeta = user.app_metadata ?? {};
  const rawRole = typeof appMeta.app_role === 'string' ? appMeta.app_role.toLowerCase() : 'client';
  const role: AppRole =
    rawRole === 'provider' || rawRole === 'nurse' || rawRole === 'client' ? rawRole : 'client';
  const email = normalizeEmail(user.email ?? '');
  const fullName =
    typeof meta.full_name === 'string' && meta.full_name.trim()
      ? meta.full_name.trim()
      : email.split('@')[0] || 'NovaLife Member';
  const onboardingGoals = Array.isArray(meta.onboarding_goals)
    ? meta.onboarding_goals.filter((g): g is string => typeof g === 'string')
    : [];

  return {
    id: user.id,
    email,
    fullName,
    role,
    onboardingGoals,
    createdAt: user.created_at,
  };
}

export const AuthService = {
  isConfigured(): boolean {
    return isSupabaseConfigured;
  },

  async getCurrentSession(): Promise<Session | null> {
    if (!isSupabaseConfigured) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      console.warn('[NovaLife Auth] getSession error:', error.message);
      return null;
    }
    return data.session;
  },

  async fetchUserProfile(userId: string): Promise<UserAccountProfile | null> {
    if (!isSupabaseConfigured) return null;
    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.warn('[NovaLife Auth] fetchUserProfile error:', error.message);
      return null;
    }
    return data ? mapUserProfileRow(data) : null;
  },

  async findClientIdForAuthUser(userId: string, email?: string): Promise<string | null> {
    if (!isSupabaseConfigured) return null;

    const { data: byAuth } = await supabase
      .from('clients')
      .select('id')
      .eq('auth_user_id', userId)
      .maybeSingle();

    if (byAuth?.id) return byAuth.id;

    if (email) {
      const { data: byEmail } = await supabase
        .from('clients')
        .select('id')
        .ilike('email', normalizeEmail(email))
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (byEmail?.id) return byEmail.id;
    }

    return null;
  },

  async signUp(payload: SignUpPayload): Promise<AuthActionResult> {
    const validationError = validateSignUpInput({
      fullName: payload.fullName,
      email: payload.email,
      password: payload.password,
    });
    if (validationError) {
      return { ok: false, error: validationError };
    }

    if (!isSupabaseConfigured) {
      return {
        ok: false,
        error: 'Supabase is not configured in this build. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
      };
    }

    const email = normalizeEmail(payload.email);
    const fullName = payload.fullName.trim();
    const redirectTo = getAuthRedirectUrl();

    const { data, error } = await supabase.auth.signUp({
      email,
      password: payload.password,
      options: {
        emailRedirectTo: redirectTo,
        data: {
          full_name: fullName,
          phone: payload.phone?.trim() ?? '',
          location: payload.location?.trim() ?? '',
          occupation: payload.occupation?.trim() ?? '',
          onboarding_goals: payload.onboardingGoals ?? [],
        },
      },
    });

    if (error) {
      const code = (error as { code?: string }).code;
      const alreadyExists =
        code === 'user_already_exists' ||
        code === 'email_exists' ||
        error.message.toLowerCase().includes('already registered');
      return {
        ok: false,
        error: formatAuthErrorMessage(error.message, code),
        errorCode: code,
        alreadyExists,
      };
    }

    // Handle Supabase obfuscated existing-user response when email confirmation is enabled
    if (isObfuscatedExistingUserResponse(data.user, data.session)) {
      return {
        ok: false,
        alreadyExists: true,
        errorCode: 'user_already_exists',
        error: 'An account with this email already exists. Try signing in instead.',
      };
    }

    const user = data.user;
    const session = data.session;

    let profile: UserAccountProfile | null = null;
    let clientId: string | null = null;

    if (session && user) {
      profile = await AuthService.fetchUserProfile(user.id);
      clientId = profile?.clientId ?? (await AuthService.findClientIdForAuthUser(user.id, email));
    } else if (user) {
      // Trigger on auth.users has already created/linked the client row even before email verification
      clientId = await AuthService.findClientIdForAuthUser(user.id, email);
    }

    return {
      ok: true,
      user,
      session,
      profile,
      clientId,
      requiresEmailVerification: Boolean(user && !session),
    };
  },

  async signIn(emailRaw: string, password: string): Promise<AuthActionResult> {
    const validationError = validateSignInInput({ email: emailRaw, password });
    if (validationError) {
      return { ok: false, error: validationError };
    }

    if (!isSupabaseConfigured) {
      return {
        ok: false,
        error: 'Supabase is not configured in this build.',
      };
    }

    const email = normalizeEmail(emailRaw);
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      const code = (error as { code?: string }).code;
      const requiresEmailVerification =
        code === 'email_not_confirmed' ||
        error.message.toLowerCase().includes('email not confirmed');
      return {
        ok: false,
        error: formatAuthErrorMessage(error.message, code),
        errorCode: code,
        requiresEmailVerification,
      };
    }

    const user = data.user;
    const session = data.session;
    const profile = user ? await AuthService.fetchUserProfile(user.id) : null;
    const clientId =
      profile?.clientId ??
      (user ? await AuthService.findClientIdForAuthUser(user.id, email) : null);

    return {
      ok: true,
      user,
      session,
      profile,
      clientId,
    };
  },

  async signOut(): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.warn('[NovaLife Auth] signOut error:', error.message);
    }
  },

  async verifyEmailOtp(
    emailRaw: string,
    tokenRaw: string,
    type: 'signup' | 'recovery' | 'email' = 'signup',
  ): Promise<AuthActionResult> {
    const email = normalizeEmail(emailRaw);
    const token = tokenRaw.trim().replace(/\s+/g, '');

    if (!email) {
      return { ok: false, error: 'Please enter the email address you signed up with.' };
    }
    if (token.length < 6) {
      return { ok: false, error: 'Please enter the full verification code from your email.' };
    }
    if (!isSupabaseConfigured) {
      return { ok: false, error: 'Supabase is not configured in this build.' };
    }

    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type,
    });

    if (error) {
      const code = (error as { code?: string }).code;
      return {
        ok: false,
        error: formatAuthErrorMessage(error.message, code),
        errorCode: code,
      };
    }

    const user = data.user;
    const session = data.session;
    const profile = user ? await AuthService.fetchUserProfile(user.id) : null;
    const clientId =
      profile?.clientId ??
      (user ? await AuthService.findClientIdForAuthUser(user.id, email) : null);

    return {
      ok: true,
      user,
      session,
      profile,
      clientId,
    };
  },

  async resendVerificationEmail(emailRaw: string): Promise<AuthActionResult> {
    const email = normalizeEmail(emailRaw);
    if (!email) {
      return { ok: false, error: 'Enter your email address first.' };
    }
    if (!isSupabaseConfigured) {
      return { ok: false, error: 'Supabase is not configured in this build.' };
    }

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: {
        emailRedirectTo: getAuthRedirectUrl(),
      },
    });

    if (error) {
      const code = (error as { code?: string }).code;
      return {
        ok: false,
        error: formatAuthErrorMessage(error.message, code),
        errorCode: code,
      };
    }

    return { ok: true };
  },

  async sendPasswordResetEmail(emailRaw: string): Promise<AuthActionResult> {
    const email = normalizeEmail(emailRaw);
    if (!email) {
      return { ok: false, error: 'Please enter your email address.' };
    }
    if (!isSupabaseConfigured) {
      return { ok: false, error: 'Supabase is not configured in this build.' };
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: getAuthRedirectUrl(),
    });

    if (error) {
      const code = (error as { code?: string }).code;
      return {
        ok: false,
        error: formatAuthErrorMessage(error.message, code),
        errorCode: code,
      };
    }

    return { ok: true };
  },

  async updatePassword(newPassword: string): Promise<AuthActionResult> {
    const validationError = validatePassword(newPassword);
    if (validationError) {
      return { ok: false, error: validationError };
    }
    if (!isSupabaseConfigured) {
      return { ok: false, error: 'Supabase is not configured in this build.' };
    }

    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      const code = (error as { code?: string }).code;
      return {
        ok: false,
        error: formatAuthErrorMessage(error.message, code),
        errorCode: code,
      };
    }

    return {
      ok: true,
      user: data.user,
    };
  },

  async updateUserProfile(
    userId: string,
    patch: { fullName?: string; onboardingGoals?: string[] },
  ): Promise<UserAccountProfile | null> {
    if (!isSupabaseConfigured) return null;

    const updatePayload: { full_name?: string; onboarding_goals?: string[] } = {};
    if (patch.fullName !== undefined) {
      updatePayload.full_name = patch.fullName.trim();
    }
    if (patch.onboardingGoals !== undefined) {
      updatePayload.onboarding_goals = patch.onboardingGoals;
    }

    const { data, error } = await supabase
      .from('user_profiles')
      .update(updatePayload)
      .eq('id', userId)
      .select('*')
      .maybeSingle();

    if (error) {
      console.warn('[NovaLife Auth] updateUserProfile error:', error.message);
      return null;
    }

    return data ? mapUserProfileRow(data) : null;
  },

  async handleCallbackUrl(url: string): Promise<AuthCallbackResult> {
    if (!isSupabaseConfigured) {
      return { handled: false, ok: false };
    }

    const params = parseAuthCallbackUrl(url);
    if (!hasAuthCallbackPayload(params)) {
      return { handled: false, ok: false };
    }

    if (params.error || params.errorDescription) {
      return {
        handled: true,
        ok: false,
        error: formatAuthErrorMessage(params.errorDescription ?? params.error, params.errorCode),
      };
    }

    const isPasswordRecovery = params.type === 'recovery';

    if (params.accessToken && params.refreshToken) {
      const { data, error } = await supabase.auth.setSession({
        access_token: params.accessToken,
        refresh_token: params.refreshToken,
      });
      if (error) {
        return {
          handled: true,
          ok: false,
          error: formatAuthErrorMessage(error.message),
        };
      }
      return {
        handled: true,
        ok: true,
        isPasswordRecovery,
        session: data.session,
      };
    }

    if (params.code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(params.code);
      if (error) {
        return {
          handled: true,
          ok: false,
          error: formatAuthErrorMessage(error.message),
        };
      }
      return {
        handled: true,
        ok: true,
        isPasswordRecovery,
        session: data.session,
      };
    }

    if (params.tokenHash && params.type) {
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash: params.tokenHash,
        type: params.type as EmailOtpType,
      });
      if (error) {
        return {
          handled: true,
          ok: false,
          error: formatAuthErrorMessage(error.message),
        };
      }
      return {
        handled: true,
        ok: true,
        isPasswordRecovery,
        session: data.session,
      };
    }

    return { handled: false, ok: false };
  },
};
