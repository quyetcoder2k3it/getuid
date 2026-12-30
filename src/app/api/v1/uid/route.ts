import { NextRequest, NextResponse } from "next/server";
import { getFacebookUid, type FbUidResult } from "@/lib/fb-uid";
import { CORS_HEADERS, checkApiKey, checkRateLimit } from "@/lib/api-guard";

const MAX_BATCH_SIZE = 50;
const CONCURRENCY = 5;

function serializeResult(r: FbUidResult) {
  return {
    success: r.success,
    input: r.input,
    uid: r.uid ?? null,
    owner_uid: r.ownerUid ?? null,
    post_id: r.postId ?? null,
    photo_id: r.photoId ?? null,
    name: r.name ?? null,
    type: r.type ?? null,
    method: r.method ?? null,
    profile_url: r.profileUrl ?? null,
    normalized_url: r.normalizedUrl ?? null,
    error: r.error ?? null,
  };
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function next() {
    while (nextIndex < items.length) {
      const current = nextIndex++;
      results[current] = await worker(items[current]);
    }
  }

  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    () => next()
  );
  await Promise.all(workers);
  return results;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * GET /api/v1/uid?url=https://facebook.com/zuck[&format=json|text]
 */
export async function GET(request: NextRequest) {
  const startedAt = Date.now();

  const auth = checkApiKey(request);
  if (!auth.authorized) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message:
            "Thiếu hoặc sai API Key. Truyền qua header X-API-Key, Authorization: Bearer <key> hoặc query ?api_key=<key>.",
        },
      },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  const rate = checkRateLimit(request, auth.apiKey);
  const headers = { ...CORS_HEADERS, ...rate.headers };

  if (!rate.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "RATE_LIMITED",
          message: "Vượt quá giới hạn số request mỗi phút. Vui lòng thử lại sau.",
        },
      },
      { status: 429, headers }
    );
  }

  const url =
    request.nextUrl.searchParams.get("url")?.trim() ||
    request.nextUrl.searchParams.get("link")?.trim() ||
    "";
  const format = (
    request.nextUrl.searchParams.get("format") || "json"
  ).toLowerCase();

  if (!url) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "MISSING_URL",
          message:
            "Thiếu tham số `url`. Ví dụ: GET /api/v1/uid?url=https://facebook.com/zuck",
        },
      },
      { status: 400, headers }
    );
  }

  const result = await getFacebookUid(url);
  const latencyMs = Date.now() - startedAt;

  if (format === "text") {
    if (!result.success || !result.uid) {
      return new NextResponse(result.error || "NOT_FOUND", {
        status: 404,
        headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    return new NextResponse(result.uid, {
      status: 200,
      headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return NextResponse.json(
    {
      success: result.success,
      data: serializeResult(result),
      meta: {
        latency_ms: latencyMs,
        timestamp: new Date().toISOString(),
      },
    },
    { status: result.success ? 200 : 422, headers }
  );
}

/**
 * POST /api/v1/uid
 * Body (single): { "url": "https://facebook.com/zuck" }
 * Body (batch):  { "urls": ["https://facebook.com/zuck", "..."] }
 */
export async function POST(request: NextRequest) {
  const startedAt = Date.now();

  const auth = checkApiKey(request);
  if (!auth.authorized) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message:
            "Thiếu hoặc sai API Key. Truyền qua header X-API-Key, Authorization: Bearer <key> hoặc query ?api_key=<key>.",
        },
      },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  const rate = checkRateLimit(request, auth.apiKey);
  const headers = { ...CORS_HEADERS, ...rate.headers };

  if (!rate.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "RATE_LIMITED",
          message: "Vượt quá giới hạn số request mỗi phút. Vui lòng thử lại sau.",
        },
      },
      { status: 429, headers }
    );
  }

  try {
    const body = await request.json();

    // Batch mode
    if (Array.isArray(body?.urls)) {
      const cleaned = body.urls
        .map((u: unknown) => (typeof u === "string" ? u.trim() : ""))
        .filter((u: string) => u.length > 0);

      if (cleaned.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "EMPTY_URLS",
              message: "Mảng `urls` không được rỗng.",
            },
          },
          { status: 400, headers }
        );
      }

      if (cleaned.length > MAX_BATCH_SIZE) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "BATCH_LIMIT_EXCEEDED",
              message: `Tối đa ${MAX_BATCH_SIZE} link mỗi request.`,
            },
          },
          { status: 400, headers }
        );
      }

      const rawResults = await runWithConcurrency(
        cleaned,
        CONCURRENCY,
        (u: string) => getFacebookUid(u)
      );
      const data = rawResults.map(serializeResult);
      const succeeded = data.filter((d) => d.success).length;

      return NextResponse.json(
        {
          success: true,
          summary: {
            total: data.length,
            succeeded,
            failed: data.length - succeeded,
          },
          data,
          meta: {
            latency_ms: Date.now() - startedAt,
            timestamp: new Date().toISOString(),
          },
        },
        { status: 200, headers }
      );
    }

    // Single mode
    const url =
      typeof body?.url === "string"
        ? body.url.trim()
        : typeof body?.link === "string"
          ? body.link.trim()
          : "";

    if (!url) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "MISSING_URL",
            message:
              'Body JSON cần có `"url": "..."` hoặc `"urls": ["..."]`.',
          },
        },
        { status: 400, headers }
      );
    }

    const result = await getFacebookUid(url);
    return NextResponse.json(
      {
        success: result.success,
        data: serializeResult(result),
        meta: {
          latency_ms: Date.now() - startedAt,
          timestamp: new Date().toISOString(),
        },
      },
      { status: result.success ? 200 : 422, headers }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INVALID_JSON",
          message: "Body phải là JSON hợp lệ.",
        },
      },
      { status: 400, headers }
    );
  }
}
