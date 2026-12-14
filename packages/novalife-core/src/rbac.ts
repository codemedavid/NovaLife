export type NovaLifeRole = 'provider' | 'nurse' | 'client';

export interface McpActor {
  userId: string;
  email: string;
  fullName: string;
  role: NovaLifeRole;
  clientId?: string | null;
  nurseId?: string | null;
  scopes?: string[];
}

export const DEFAULT_PROVIDER_ACTOR: McpActor = {
  userId: 'sir-larry',
  email: 'sir.larry@novalife.health',
  fullName: 'Sir Larry, NP',
  role: 'provider',
};

/**
 * Role-based access policy for NovaLife MCP tools.
 * At launch, only 'provider' accounts are permitted to connect via OAuth and execute clinic tools.
 * Structured cleanly so 'nurse' and 'client' allowlists can be enabled later without rewriting tool handlers.
 */
const ALLOWED_ROLES_AT_LAUNCH: ReadonlySet<NovaLifeRole> = new Set(['provider']);

export function canRoleConnectMcp(role: NovaLifeRole): boolean {
  return ALLOWED_ROLES_AT_LAUNCH.has(role);
}

export function assertActorCanExecuteTool(actor: McpActor, toolName: string): void {
  if (!ALLOWED_ROLES_AT_LAUNCH.has(actor.role)) {
    throw new Error(
      `Forbidden: role "${actor.role}" is not enabled for MCP tool "${toolName}". Provider access is required.`,
    );
  }
}
