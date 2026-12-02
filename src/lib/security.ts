// src/lib/security.ts
// Server-side abuse prevention: disposable email blocklist, honeypot & timing
// bot checks, persistent per-IP rate limiting (Upstash Redis REST -> PostgreSQL
// rate_limits table -> in-memory fallback), and optional Cloudflare Turnstile.
import { incrementPersistentRateLimit, isDatabaseConfigured } from './db';

/**
 * Curated blocklist of common throwaway / disposable email domains.
 * Checked against exact domain matches AND subdomains (e.g. sub.yopmail.com).
 */
export const DISPOSABLE_EMAIL_DOMAINS: ReadonlySet<string> = new Set([
  '0-mail.com',
  '10minutemail.com',
  '10minutemail.net',
  '10minutemail.org',
  '20minutemail.com',
  'anonbox.net',
  'binkmail.com',
  'bobmail.info',
  'burnermail.io',
  'chammy.info',
  'crazymailing.com',
  'devnullmail.com',
  'discard.email',
  'dispostable.com',
  'dodgit.com',
  'dropmail.me',
  'e4ward.com',
  'emailondeck.com',
  'emailtemporaneo.it',
  'fakeinbox.com',
  'fakemailgenerator.com',
  'filzmail.com',
  'getairmail.com',
  'getnada.com',
  'grr.la',
  'guerrillamail.biz',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'guerrillamailblock.com',
  'haltospam.com',
  'harakirimail.com',
  'inboxalias.com',
  'inboxbear.com',
  'incognitomail.org',
  'instant-mail.de',
  'jetable.org',
  'klzlk.com',
  'lhsdv.com',
  'mailcatch.com',
  'maildrop.cc',
  'mailin8r.com',
  'mailinator.com',
  'mailinator.net',
  'mailinator2.com',
  'mailmetrash.com',
  'mailmoat.com',
  'mailnesia.com',
  'mailnull.com',
  'mailsac.com',
  'mailshell.com',
  'mailtothis.com',
  'meltmail.com',
  'mintemail.com',
  'mohmal.com',
  'moakt.com',
  'mytemp.email',
  'nada.email',
  'notmailinator.com',
  'pokemail.net',
  'reallymymail.com',
  'safetymail.info',
  'sendspamhere.com',
  'sharklasers.com',
  'sogetthis.com',
  'spam4.me',
  'spambog.com',
  'spambox.us',
  'spamgourmet.com',
  'suremail.info',
  'temp-mail.io',
  'temp-mail.org',
  'tempail.com',
  'tempinbox.com',
  'tempmail.com',
  'tempmail.dev',
  'tempmail.net',
  'tempmailaddress.com',
  'tempmailo.com',
  'thisisnotmyrealemail.com',
  'throwawaymail.com',
  'trash-mail.com',
  'trashmail.com',
  'trashmail.de',
  'trashmail.net',
  'veryrealemail.com',
  'wegwerfmail.de',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
  'zippymail.info',
]);

const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmailFormat(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length <= 254 && BASIC_EMAIL_REGEX.test(trimmed);
}

/**
 * Returns the matched disposable domain if `email` belongs to a known
 * throwaway email provider (including subdomains), otherwise null.
 */
export function getDisposableEmailDomain(email: string): string | null {
  const normalized = email.trim().toLowerCase();
  const atIdx = normalized.lastIndexOf('@');
  if (atIdx < 1) return null;
  const domain = normalized.slice(atIdx + 1).replace(/\.+$/, '');
  if (!domain) return null;

  const labels = domain.split('.');
  for (let i = 0; i <= labels.length - 2; i++) {
    const candidate = labels.slice(i).join('.');
    if (DISPOSABLE_EMAIL_DOMAINS.has(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function isDisposableEmail(email: string): boolean {
  return getDisposableEmailDomain(email) !== null;
}

/**
 * Also checks whether a username itself embeds a known disposable domain token
 * (e.g., bots reusing throwaway email strings as usernames).
 */
export function containsDisposableDomainToken(input: string): boolean {
  const lower = input.trim().toLowerCase();
  for (const domain of DISPOSABLE_EMAIL_DOMAINS) {
    const base = domain.split('.')[0];
    if (base.length >= 6 && lower.includes(base)) {
      return true;
    }
  }
  return false;
}

/**
 * Detects automated bot sign-up submissions via:
 * 1) Non-empty hidden honeypot field (`website`, `companyUrl`, or `honeypot`)
 * 2) Impossibly fast form submission (< 800ms since form mount)
 */
export function isBotRegistrationSubmission(body: Record<string, unknown>): boolean {
  const honeypotCandidates = [body.website, body.companyUrl, body.honeypot];
  for (const field of honeypotCandidates) {
    if (typeof field === 'string' && field.trim().length > 0) {
      return true;
    }
  }

  if (typeof body.formLoadedAt === 'number' && Number.isFinite(body.formLoadedAt)) {
    const elapsedMs = Date.now() - body.formLoadedAt;
    // Human cannot type a username + 2 password fields in under 800ms
    if (elapsedMs >= 0 && elapsedMs < 800) {
      return true;
    }
  }

  return false;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);
  return 'unknown';
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const memoryRateLimitStore = new Map<string, MemoryBucket>();
const MAX_MEMORY_BUCKETS = 2000;

function checkInMemoryRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): RateLimitResult {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;

  if (memoryRateLimitStore.size > MAX_MEMORY_BUCKETS) {
    for (const [k, bucket] of memoryRateLimitStore.entries()) {
      if (bucket.resetAt <= now) {
        memoryRateLimitStore.delete(k);
      }
    }
  }

  const existing = memoryRateLimitStore.get(key);
  if (!existing || existing.resetAt <= now) {
    memoryRateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: Math.max(0, limit - 1), retryAfterSeconds: windowSeconds };
  }

  existing.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  if (existing.count > limit) {
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds,
  };
}

/**
 * Distributed-ready persistent per-IP rate limiter:
 * 1) Upstash Redis REST (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`)
 * 2) PostgreSQL `rate_limits` table (persists across Vercel serverless cold starts)
 * 3) In-memory fixed-window fallback (local dev without DB/Redis)
 */
export async function checkRateLimit(params: {
  request: Request;
  namespace: string;
  limit: number;
  windowSeconds: number;
}): Promise<RateLimitResult> {
  const ip = getClientIp(params.request);
  const key = `wt:rl:${params.namespace}:${ip}`;
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (upstashUrl && upstashToken) {
    try {
      const endpoint = `${upstashUrl.replace(/\/$/, '')}/pipeline`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', key],
          ['EXPIRE', key, params.windowSeconds, 'NX'],
          ['TTL', key],
        ]),
        cache: 'no-store',
      });

      if (res.ok) {
        const json = (await res.json()) as Array<{ result?: unknown }>;
        const count = Number(json[0]?.result ?? 1);
        const ttl = Number(json[2]?.result ?? params.windowSeconds);
        const retryAfterSeconds = ttl > 0 ? ttl : params.windowSeconds;

        if (count > params.limit) {
          return { allowed: false, remaining: 0, retryAfterSeconds };
        }
        return {
          allowed: true,
          remaining: Math.max(0, params.limit - count),
          retryAfterSeconds,
        };
      }
    } catch {
      // Fall through to PostgreSQL or in-memory limiter
    }
  }

  if (isDatabaseConfigured()) {
    try {
      const { count, retryAfterSeconds } = await incrementPersistentRateLimit(
        key,
        params.windowSeconds
      );
      if (count > params.limit) {
        return { allowed: false, remaining: 0, retryAfterSeconds };
      }
      return {
        allowed: true,
        remaining: Math.max(0, params.limit - count),
        retryAfterSeconds,
      };
    } catch {
      // Fall back to in-memory limiter if DB is temporarily unreachable
    }
  }

  return checkInMemoryRateLimit(key, params.limit, params.windowSeconds);
}

/**
 * Optional Cloudflare Turnstile verification.
 * Automatically activates when `TURNSTILE_SECRET_KEY` is configured in Vercel.
 */
export async function verifyTurnstileIfConfigured(
  token: unknown,
  remoteIp: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const secretKey = process.env.TURNSTILE_SECRET_KEY;
  if (!secretKey) {
    return { ok: true };
  }

  const cleanToken = typeof token === 'string' ? token.trim() : '';
  if (!cleanToken) {
    return { ok: false, error: 'Security verification is required. Please try again.' };
  }

  try {
    const formData = new URLSearchParams();
    formData.set('secret', secretKey);
    formData.set('response', cleanToken);
    if (remoteIp && remoteIp !== 'unknown') {
      formData.set('remoteip', remoteIp);
    }

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formData.toString(),
      cache: 'no-store',
    });

    if (!res.ok) {
      return { ok: false, error: 'Unable to verify security check. Please retry.' };
    }

    const data = (await res.json()) as { success?: boolean };
    if (!data.success) {
      return { ok: false, error: 'Security verification failed. Please retry.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Unable to reach security verification service.' };
  }
}
