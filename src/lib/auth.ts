import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export const SESSION_COOKIE_NAME = 'jobwork_erp_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type SessionRole = 'owner' | 'manager' | 'staff' | 'contractor' | 'cutting_master' | 'warehouse';

export interface SessionUser {
  id?: string;
  name: string;
  email?: string;
  role: SessionRole;
  title: string;
  contractorId?: string;
  contractorName?: string;
  canEdit: boolean;
  canDelete: boolean;
  canPay: boolean;
  allowedSections?: string[];
  loginTime: string;
}

interface SessionPayload extends SessionUser {
  exp: number;
}

function getSecret(): string {
  const explicit = process.env.AUTH_SECRET || process.env.SESSION_SECRET;
  if (explicit && explicit.length >= 16) return explicit;
  // Deterministic fallback scoped to this deployment/environment so sessions survive across serverless instances
  // Set AUTH_SECRET in .env.local / Vercel Environment Variables for production hardening.
  const seed =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.VERCEL_PROJECT_ID ||
    'dev-only-jobwork-erp-session-secret';
  return crypto.createHash('sha256').update(`jobwork-erp-hmac:${seed}`).digest('hex');
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4;
  const padded = pad ? normalized + '='.repeat(4 - pad) : normalized;
  return Buffer.from(padded, 'base64').toString('utf8');
}

function sign(data: string): string {
  return base64UrlEncode(crypto.createHmac('sha256', getSecret()).update(data).digest());
}

export function createSessionToken(user: SessionUser): string {
  const payload: SessionPayload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = sign(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string | undefined | null): SessionUser | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = sign(encodedPayload);
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(base64UrlDecode(encodedPayload)) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    if (!['owner', 'manager', 'staff', 'contractor', 'cutting_master', 'warehouse'].includes(parsed.role)) return null;

    const { exp: _exp, ...user } = parsed;
    return user;
  } catch {
    return null;
  }
}

export function setSessionCookie(res: NextResponse, user: SessionUser): void {
  const token = createSessionToken(user);
  res.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

function parseCookieHeader(header: string | null, name: string): string | null {
  if (!header) return null;
  const pairs = header.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

export async function getSession(req?: Request): Promise<SessionUser | null> {
  if (req) {
    const token = parseCookieHeader(req.headers.get('cookie'), SESSION_COOKIE_NAME);
    return verifySessionToken(token);
  }
  try {
    const store = await cookies();
    return verifySessionToken(store.get(SESSION_COOKIE_NAME)?.value);
  } catch {
    return null;
  }
}

export interface RequireAuthOptions {
  roles?: SessionRole[];
  requireEdit?: boolean;
  requireDelete?: boolean;
  requirePay?: boolean;
}

export async function requireAuth(
  req?: Request,
  options: RequireAuthOptions = {}
): Promise<{ session: SessionUser; error?: undefined } | { session?: undefined; error: NextResponse }> {
  const session = await getSession(req);
  if (!session) {
    return {
      error: NextResponse.json(
        { success: false, error: 'Authentication required. Please sign in.' },
        { status: 401 }
      ),
    };
  }

  if (options.roles && !options.roles.includes(session.role)) {
    return {
      error: NextResponse.json(
        { success: false, error: 'You do not have permission to access this resource.' },
        { status: 403 }
      ),
    };
  }

  if (session.role !== 'owner') {
    if (options.requireEdit && !session.canEdit) {
      return {
        error: NextResponse.json(
          { success: false, error: 'Edit permission required.' },
          { status: 403 }
        ),
      };
    }
    if (options.requireDelete && !session.canDelete) {
      return {
        error: NextResponse.json(
          { success: false, error: 'Delete permission required.' },
          { status: 403 }
        ),
      };
    }
    if (options.requirePay && !session.canPay) {
      return {
        error: NextResponse.json(
          { success: false, error: 'Payment permission required.' },
          { status: 403 }
        ),
      };
    }
  }

  return { session };
}
