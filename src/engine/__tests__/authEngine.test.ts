import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  evaluatePasswordStrength,
  formatAuthErrorMessage,
  getHomeRouteForRole,
  hasAuthCallbackPayload,
  isObfuscatedExistingUserResponse,
  isValidEmail,
  normalizeEmail,
  parseAuthCallbackUrl,
  pickRecommendedFlowIdForGoals,
  resolveClientForAuthUser,
  validateSignInInput,
  validateSignUpInput,
} from '@/engine/authEngine';
import { INITIAL_APP_STATE } from '@/data/seed';

describe('authEngine', () => {
  it('validates and normalizes email addresses and credentials', () => {
    assert.equal(normalizeEmail('  Sophia@NovaLife.IO '), 'sophia@novalife.io');
    assert.equal(isValidEmail('sophia@novalife.io'), true);
    assert.equal(isValidEmail('not-an-email'), false);
    assert.equal(isValidEmail('missing@tld'), false);

    assert.equal(
      validateSignUpInput({
        fullName: 'Sophia Morales',
        email: 'sophia@novalife.io',
        password: 'Password123!',
      }),
      null,
    );
    assert.ok(
      validateSignUpInput({
        fullName: 'A',
        email: 'sophia@novalife.io',
        password: 'Password123!',
      }),
    );
    assert.ok(
      validateSignUpInput({
        fullName: 'Sophia Morales',
        email: 'sophia@novalife.io',
        password: '123',
      }),
    );

    assert.equal(
      validateSignInInput({ email: 'sophia@novalife.io', password: 'secret' }),
      null,
    );
    assert.ok(validateSignInInput({ email: 'bad', password: 'secret' }));
    assert.ok(validateSignInInput({ email: 'sophia@novalife.io', password: '' }));
  });

  it('evaluates password strength levels accurately', () => {
    assert.equal(evaluatePasswordStrength('').level, 'empty');
    assert.equal(evaluatePasswordStrength('abc').level, 'weak');
    assert.equal(evaluatePasswordStrength('abcdef1').level, 'fair');
    assert.equal(evaluatePasswordStrength('NovaLife2026!').level, 'strong');
  });

  it('detects Supabase obfuscated duplicate signup responses', () => {
    assert.equal(
      isObfuscatedExistingUserResponse({ identities: [] }, null),
      true,
    );
    assert.equal(
      isObfuscatedExistingUserResponse({ identities: [{ id: '1' }] }, null),
      false,
    );
    assert.equal(
      isObfuscatedExistingUserResponse({ identities: [] }, { access_token: 'tok' }),
      false,
    );
  });

  it('maps Supabase auth errors to human-friendly messages', () => {
    assert.ok(
      /incorrect email or password/i.test(formatAuthErrorMessage('Invalid login credentials')),
    );
    assert.ok(/verify your email/i.test(formatAuthErrorMessage('Email not confirmed')));
    assert.ok(/already exists/i.test(formatAuthErrorMessage('User already registered')));
    assert.ok(/too many email requests/i.test(formatAuthErrorMessage('Email rate limit exceeded')));
  });

  it('parses deep-link auth callbacks from both hash fragments and query strings', () => {
    const implicit = parseAuthCallbackUrl(
      'novalife://auth/callback#access_token=acc123&refresh_token=ref456&type=signup',
    );
    assert.equal(implicit.accessToken, 'acc123');
    assert.equal(implicit.refreshToken, 'ref456');
    assert.equal(implicit.type, 'signup');
    assert.equal(hasAuthCallbackPayload(implicit), true);

    const pkce = parseAuthCallbackUrl(
      'https://app.novalife.io/auth/callback?code=pkce-xyz&type=recovery',
    );
    assert.equal(pkce.code, 'pkce-xyz');
    assert.equal(pkce.type, 'recovery');
    assert.equal(hasAuthCallbackPayload(pkce), true);

    const tokenHash = parseAuthCallbackUrl(
      'novalife://auth/callback?token_hash=th_999&type=email',
    );
    assert.equal(tokenHash.tokenHash, 'th_999');
    assert.equal(tokenHash.type, 'email');
    assert.equal(hasAuthCallbackPayload(tokenHash), true);

    const plain = parseAuthCallbackUrl('novalife://welcome');
    assert.equal(hasAuthCallbackPayload(plain), false);
  });

  it('resolves client records for signed-in users by profile clientId, authUserId, or email', () => {
    const clients = INITIAL_APP_STATE.clients;
    const byProfile = resolveClientForAuthUser(clients, {
      profile: {
        id: 'uid-1',
        email: 'other@example.com',
        fullName: 'Elena Rostova',
        role: 'client',
        clientId: 'client-elena',
        onboardingGoals: [],
      },
    });
    assert.equal(byProfile?.id, 'client-elena');

    const byEmail = resolveClientForAuthUser(clients, {
      email: 'MARCUS@VANCECAPITAL.CO',
    });
    assert.equal(byEmail?.id, 'client-marcus');

    assert.equal(getHomeRouteForRole('client'), '/(client)');
    assert.equal(getHomeRouteForRole('provider'), '/(provider)');
    assert.equal(getHomeRouteForRole('nurse'), '/(nurse)');
  });

  it('recommends matching qualification flows from selected onboarding goals', () => {
    const flowIds = ['flow-glp1-weight-loss', 'flow-executive-peptides', 'flow-sleep-longevity'];
    assert.equal(
      pickRecommendedFlowIdForGoals(['Metabolic Reset'], flowIds),
      'flow-glp1-weight-loss',
    );
    assert.equal(
      pickRecommendedFlowIdForGoals(['Deep Sleep & Recovery'], flowIds),
      'flow-sleep-longevity',
    );
    assert.equal(
      pickRecommendedFlowIdForGoals(['Executive Energy & Focus'], flowIds),
      'flow-executive-peptides',
    );
  });
});
