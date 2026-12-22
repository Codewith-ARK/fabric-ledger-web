import { createAuthClient } from '@neon/auth';
import { BetterAuthReactAdapter } from '@neon/auth/react/adapters';
import type { DashboardPreferences } from '../../features/dashboard/domain/dashboardPreferences';

const upstreamConfigured = !!import.meta.env.VITE_NEON_AUTH_URL;
const url = window.location.origin + '/api/auth';
const apiUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;

export const configured = upstreamConfigured && !!apiUrl;

// Preserve the specific adapter type, not the generic factory's return type.
const reactAdapter = BetterAuthReactAdapter();
function createClient(authUrl: string) {
  return createAuthClient(authUrl, { adapter: reactAdapter });
}

let client: ReturnType<typeof createClient> | undefined;

export function authClient() {
  if (!upstreamConfigured) throw new Error('VITE_NEON_AUTH_URL is missing.');
  return (client ??= createClient(url));
}

export class CloudError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function getIdentity() {
  const auth = authClient();
  const { data, error } = await auth.getSession();

  if (error) {
    throw new Error('Could not verify the session.');
  }

  if (!data?.user?.id) return undefined;

  const response = await fetch(
    `${url.replace(/\/$/, '')}/token`,
    {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    }
  );

  if (!response.ok) {
    throw new Error('Could not obtain the authentication token.');
  }

  const result: unknown = await response.json();

  if (
    typeof result !== 'object' ||
    result === null ||
    !('token' in result) ||
    typeof result.token !== 'string' ||
    !result.token
  ) {
    throw new Error('Invalid authentication token.');
  }

  return {
    id: data.user.id,
    email: data.user.email,
    token: result.token,
  };
}

export async function cloudPost(
  path: string,
  body: unknown,
  token: string,
): Promise<{ sequence: number; backup?: unknown; dashboard?: DashboardPreferences }> {
  if (!apiUrl) throw new Error('VITE_API_BASE_URL is missing.');
  const response = await fetch(apiUrl.replace(/\/$/, '') + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(60_000),
  });
  const result = await response.json().catch(() => null) as {
    sequence?: number;
    error?: string;
    backup?: unknown;
    dashboard?: DashboardPreferences;
  } | null;
  if (!response.ok) {
    throw new CloudError(result?.error ?? 'Cloud service unavailable.', response.status);
  }
  if (typeof result?.sequence !== 'number' || !Number.isSafeInteger(result.sequence) || result.sequence < 0) {
    throw new Error('Invalid synchronization confirmation.');
  }
  return { sequence: result.sequence, backup: result.backup, dashboard: result.dashboard };
}
