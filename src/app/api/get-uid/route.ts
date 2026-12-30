import { NextRequest, NextResponse } from "next/server";
import { getFacebookUid, type FbUidResult } from "@/lib/fb-uid";

const MAX_BATCH_SIZE = 50;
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

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Batch mode: { urls: string[] }
    if (Array.isArray(body?.urls)) {
      const cleaned = body.urls
        .map((u: unknown) => (typeof u === "string" ? u.trim() : ""))
        .filter((u: string) => u.length > 0);

      if (cleaned.length === 0) {
        return NextResponse.json(
          { success: false, error: "Danh sách link đang trống." },
          { status: 400 }
        );
      }

      if (cleaned.length > MAX_BATCH_SIZE) {
        return NextResponse.json(
          {
            success: false,
            error: `Chỉ hỗ trợ tối đa ${MAX_BATCH_SIZE} link mỗi lần.`,
          },
          { status: 400 }
        );
      }

      const results: FbUidResult[] = await runWithConcurrency(
        cleaned,
        CONCURRENCY,
        (url: string) => getFacebookUid(url)
      );

      return NextResponse.json({
        success: true,
        total: results.length,
        succeeded: results.filter((r) => r.success).length,
        results,
      });
    }

    // Single mode: { url: string }
    const url = typeof body?.url === "string" ? body.url.trim() : "";
    if (!url) {
      return NextResponse.json(
        { success: false, error: "Vui lòng nhập link hoặc username Facebook." },
        { status: 400 }
      );
    }

    const result = await getFacebookUid(url);
    return NextResponse.json({
      success: result.success,
      result,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "Yêu cầu không hợp lệ." },
      { status: 400 }
    );
  }
}
