import { NextRequest, NextResponse } from "next/server";
import { checkTikTok } from "@/lib/tiktok";
import { CORS_HEADERS, checkApiKey, checkRateLimit } from "@/lib/api-guard";

const MAX_BATCH_SIZE = 30;
const CONCURRENCY = 5;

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
 * GET /api/v1/tiktok?url=https://www.tiktok.com/@tiktok[&format=json|text]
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
    request.nextUrl.searchParams.get("username")?.trim() ||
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
            "Thiếu tham số `url` hoặc `username`. Ví dụ: GET /api/v1/tiktok?url=@tiktok",
        },
      },
      { status: 400, headers }
    );
  }

  const result = await checkTikTok(url);
  const latencyMs = Date.now() - startedAt;

  if (format === "text") {
    if (!result.success || !result.id) {
      return new NextResponse(result.error || "NOT_FOUND", {
        status: 404,
        headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    return new NextResponse(result.id, {
      status: 200,
      headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return NextResponse.json(
    {
      success: result.success,
      data: result,
      meta: {
        latency_ms: latencyMs,
        timestamp: new Date().toISOString(),
      },
    },
    { status: result.success ? 200 : 422, headers }
  );
}

/**
 * POST /api/v1/tiktok
 * Body (single): { "url": "@tiktok" }
 * Body (batch):  { "urls": ["@tiktok", "https://vt.tiktok.com/..."] }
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
              message: `Tối đa ${MAX_BATCH_SIZE} link TikTok mỗi request.`,
            },
          },
          { status: 400, headers }
        );
      }

      const data = await runWithConcurrency(
        cleaned,
        CONCURRENCY,
        (u: string) => checkTikTok(u)
      );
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

    const url =
      typeof body?.url === "string"
        ? body.url.trim()
        : typeof body?.username === "string"
          ? body.username.trim()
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

    const result = await checkTikTok(url);
    return NextResponse.json(
      {
        success: result.success,
        data: result,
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
