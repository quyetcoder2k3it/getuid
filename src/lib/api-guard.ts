import { NextRequest } from "next/server";

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-API-Key",
  "Access-Control-Max-Age": "86400",
};

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateLimitBucket>();

function getAllowedApiKeys(): Set<string> | null {
  const raw = process.env.API_KEYS?.trim();
  if (!raw) return null;
  const keys = raw
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  return keys.length > 0 ? new Set(keys) : null;
}

export function extractApiKey(request: NextRequest): string | null {
  const headerKey = request.headers.get("x-api-key")?.trim();
  if (headerKey) return headerKey;

  const authHeader = request.headers.get("authorization")?.trim();
  if (authHeader && /^Bearer\s+/i.test(authHeader)) {
    return authHeader.replace(/^Bearer\s+/i, "").trim();
  }

  const queryKey = request.nextUrl.searchParams.get("api_key")?.trim();
  if (queryKey) return queryKey;

  return null;
}

export function checkApiKey(request: NextRequest): {
  authorized: boolean;
  apiKey?: string;
} {
  const allowedKeys = getAllowedApiKeys();
  const providedKey = extractApiKey(request);

  // If API_KEYS env is not configured, allow public access
  if (!allowedKeys) {
    return { authorized: true, apiKey: providedKey ?? undefined };
  }

  if (!providedKey || !allowedKeys.has(providedKey)) {
    return { authorized: false };
  }

  return { authorized: true, apiKey: providedKey };
}

function getClientIdentifier(request: NextRequest, apiKey?: string): string {
  if (apiKey) return `key:${apiKey}`;
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded
    ? forwarded.split(",")[0].trim()
    : request.headers.get("x-real-ip") || "unknown";
  return `ip:${ip}`;
}

export function checkRateLimit(
  request: NextRequest,
  apiKey?: string
): {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  headers: Record<string, string>;
} {
  const limit = Math.max(
    1,
    Number(process.env.API_RATE_LIMIT_PER_MIN || "60") || 60
  );
  const windowMs = 60_000;
  const now = Date.now();
  const id = getClientIdentifier(request, apiKey);

  // Periodically prune expired buckets to avoid unbounded memory growth
  if (rateBuckets.size > 5000) {
    for (const [key, bucket] of rateBuckets.entries()) {
      if (bucket.resetAt <= now) rateBuckets.delete(key);
    }
  }

  let bucket = rateBuckets.get(id);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    rateBuckets.set(id, bucket);
  }

  bucket.count += 1;
  const remaining = Math.max(0, limit - bucket.count);
  const allowed = bucket.count <= limit;

  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(limit),
    "X-RateLimit-Remaining": String(remaining),
    "X-RateLimit-Reset": String(Math.ceil(bucket.resetAt / 1000)),
  };

  if (!allowed) {
    headers["Retry-After"] = String(
      Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
    );
  }

  return { allowed, limit, remaining, resetAt: bucket.resetAt, headers };
}
