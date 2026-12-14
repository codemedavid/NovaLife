import AsyncStorage from '@react-native-async-storage/async-storage';

import { EMPTY_APP_STATE, STATE_VERSION } from '@/data/seed';
import { SupabaseRepository } from '@/services/supabaseRepository';
import type { AppState } from '@/types/domain';

const STORAGE_KEY = 'novalife.concierge.state.v2';
const WELCOME_STORAGE_KEY = 'novalife.welcome.completed.v1';

async function loadLocalCache(): Promise<AppState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return EMPTY_APP_STATE;
    }
    const parsed = JSON.parse(raw) as AppState;
    if (
      !parsed ||
      parsed.version !== STATE_VERSION ||
      !Array.isArray(parsed.clients) ||
      !Array.isArray(parsed.programVersions) ||
      !Array.isArray(parsed.qualificationFlows) ||
      !Array.isArray(parsed.messageThreads) ||
      !Array.isArray(parsed.messages) ||
      !Array.isArray(parsed.threadReadStates)
    ) {
      return EMPTY_APP_STATE;
    }
    return parsed;
  } catch {
    return EMPTY_APP_STATE;
  }
}

/**
 * Persistence boundary combining Supabase Postgres (authoritative clinical data)
 * with AsyncStorage (local UI preferences + offline cache fallback).
 */
export const AppRepository = {
  async loadState(): Promise<AppState> {
    const local = await loadLocalCache();

    if (!SupabaseRepository.isEnabled()) {
      return local;
    }

    try {
      const remote = await SupabaseRepository.fetchWorkspace();

      const activeClientId = remote.clients.some((c) => c.id === local.activeClientId)
        ? local.activeClientId
        : (remote.clients[0]?.id ?? '');

      const activeNurseId = remote.nurses.some((n) => n.id === local.activeNurseId)
        ? local.activeNurseId
        : (remote.nurses[0]?.id ?? '');

      const merged: AppState = {
        version: STATE_VERSION,
        role: local.role,
        activeClientId,
        activeNurseId,
        clients: remote.clients,
        programs: remote.programs,
        programVersions: remote.programVersions,
        enrollments: remote.enrollments,
        overrides: remote.overrides,
        programLogs: remote.programLogs,
        nurses: remote.nurses,
        appointments: remote.appointments,
        qualificationFlows: remote.qualificationFlows,
        qualificationInvites: remote.qualificationInvites,
        messageThreads: remote.messageThreads,
        messages: remote.messages,
        threadReadStates: remote.threadReadStates,
      };

      void AppRepository.saveState(merged);
      return merged;
    } catch (err) {
      console.warn('[NovaLife] Failed to load state from Supabase, using local cache:', err);
      return local;
    }
  },

  async saveState(state: AppState): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Non-fatal in private browsing or constrained storage environments
    }
  },

  async loadWelcomeCompleted(): Promise<boolean> {
    try {
      const value = await AsyncStorage.getItem(WELCOME_STORAGE_KEY);
      return value === 'true';
    } catch {
      return false;
    }
  },

  async saveWelcomeCompleted(completed: boolean): Promise<void> {
    try {
      if (completed) {
        await AsyncStorage.setItem(WELCOME_STORAGE_KEY, 'true');
      } else {
        await AsyncStorage.removeItem(WELCOME_STORAGE_KEY);
      }
    } catch {
      // Non-fatal in constrained storage environments
    }
  },

  async resetState(): Promise<AppState> {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
      await AsyncStorage.removeItem(WELCOME_STORAGE_KEY);
    } catch {
      // Ignore storage clear errors
    }
    return EMPTY_APP_STATE;
  },
};
