import { createRemoteJWKSet, jwtVerify } from 'jose';
import {
  canRoleConnectMcp,
  DEFAULT_PROVIDER_ACTOR,
  type McpActor,
  type NovaLifeRole,
} from '@novalife/core';
import { getAdminSupabaseClient } from './supabase/admin';

export interface McpAuthResult {
  ok: true;
  actor: McpActor;
  authMode: 'oauth2_jwt' | 'static_token';
}

export interface McpAuthError {
  ok: false;
  status: 401 | 403;
  error: string;
  errorDescription: string;
}

let cachedJwksUrl = '';
let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getSupabaseJwks(supabaseUrl: string) {
  const jwksUrl = `${supabaseUrl.replace(/\/+$/, '')}/auth/v1/.well-known/jwks.json`;
  if (!cachedJwks || cachedJwksUrl !== jwksUrl) {
    cachedJwksUrl = jwksUrl;
    cachedJwks = createRemoteJWKSet(new URL(jwksUrl));
  }
  return cachedJwks;
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.get('authorization')?.trim() ?? '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    const token = auth.slice(7).trim();
    return token.length > 0 ? token : null;
  }
  const apiKey = req.headers.get('x-api-key')?.trim();
  return apiKey && apiKey.length > 0 ? apiKey : null;
}

/**
 * Verifies an incoming MCP request's Bearer token:
 * 1. Optional static fallback token (NOVALIFE_MCP_STATIC_TOKEN) for CI/headless tests.
 * 2. OAuth 2.1 JWT issued by Supabase Auth OAuth Server:
 *    - Verifies signature via Supabase JWKS (asymmetric ES256/RS256) OR falls back to supabase.auth.getUser(token).
 *    - Resolves authoritative role from public.user_profiles (never trusting user_metadata).
 *    - Enforces RBAC (provider required at launch).
 */
export async function authenticateMcpRequest(
  req: Request,
): Promise<McpAuthResult | McpAuthError> {
  const token = extractBearerToken(req);
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: 'invalid_token',
      errorDescription: 'Missing Bearer access token. Complete OAuth 2.1 authorization first.',
    };
  }

  // Optional static token for headless testing / automated scripts
  const staticToken = process.env.NOVALIFE_MCP_STATIC_TOKEN?.trim();
  if (staticToken && token === staticToken) {
    return {
      ok: true,
      actor: DEFAULT_PROVIDER_ACTOR,
      authMode: 'static_token',
    };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '';
  if (!supabaseUrl) {
    return {
      ok: false,
      status: 401,
      error: 'server_error',
      errorDescription: 'Supabase URL is not configured on the server.',
    };
  }

  let userId: string | undefined;
  let tokenEmail = '';
  let tokenScopes: string[] = [];

  // Primary verification: local cryptographic verification against Supabase JWKS
  try {
    const jwks = getSupabaseJwks(supabaseUrl);
    const { payload } = await jwtVerify(token, jwks, {
      issuer: `${supabaseUrl.replace(/\/+$/, '')}/auth/v1`,
    });
    if (typeof payload.sub === 'string' && payload.sub.length > 0) {
      userId = payload.sub;
    }
    if (typeof payload.email === 'string') {
      tokenEmail = payload.email;
    }
    if (typeof payload.scope === 'string') {
      tokenScopes = payload.scope.split(/\s+/).filter(Boolean);
    }
  } catch {
    // Fallback verification via Supabase Auth getUser(token) (covers HS256 projects)
    try {
      const admin = getAdminSupabaseClient();
      const { data, error } = await admin.auth.getUser(token);
      if (!error && data.user) {
        userId = data.user.id;
        tokenEmail = data.user.email ?? '';
      }
    } catch {
      // Handled below as 401
    }
  }

  if (!userId) {
    return {
      ok: false,
      status: 401,
      error: 'invalid_token',
      errorDescription: 'Access token is invalid or expired.',
    };
  }

  const admin = getAdminSupabaseClient();
  const { data: profile, error: profileErr } = await admin
    .from('user_profiles')
    .select('id, email, full_name, role, client_id, nurse_id')
    .eq('id', userId)
    .maybeSingle();

  if (profileErr || !profile) {
    return {
      ok: false,
      status: 403,
      error: 'insufficient_scope',
      errorDescription:
        'Authenticated user does not have a provisioned NovaLife user_profiles record.',
    };
  }

  const role = profile.role as NovaLifeRole;
  if (!canRoleConnectMcp(role)) {
    return {
      ok: false,
      status: 403,
      error: 'insufficient_scope',
      errorDescription: `Account role "${role}" is not enabled for NovaLife MCP access. Provider authorization is required.`,
    };
  }

  return {
    ok: true,
    authMode: 'oauth2_jwt',
    actor: {
      userId: profile.id,
      email: profile.email || tokenEmail,
      fullName: profile.full_name || 'NovaLife Provider',
      role,
      clientId: profile.client_id,
      nurseId: profile.nurse_id,
      scopes: tokenScopes,
    },
  };
}
