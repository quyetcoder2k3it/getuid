export type FbEntityType =
  | "profile"
  | "page"
  | "group"
  | "post"
  | "photo"
  | "video"
  | "event"
  | "unknown";

export type ExtractionMethod =
  | "direct_id"
  | "url_parse"
  | "redirect_parse"
  | "html_parse";

export interface FbUidResult {
  success: boolean;
  input: string;
  normalizedUrl?: string;
  uid?: string;
  ownerUid?: string;
  postId?: string;
  photoId?: string;
  name?: string;
  type?: FbEntityType;
  method?: ExtractionMethod;
  profileUrl?: string;
  error?: string;
}

const ALLOWED_HOSTS = new Set([
  "facebook.com",
  "www.facebook.com",
  "m.facebook.com",
  "mbasic.facebook.com",
  "web.facebook.com",
  "touch.facebook.com",
  "fb.com",
  "www.fb.com",
  "m.fb.com",
  "fb.me",
  "www.fb.me",
]);

const GENERIC_TITLES = new Set([
  "facebook",
  "log in or sign up",
  "log into facebook",
  "đăng nhập facebook",
  "đăng nhập hoặc đăng ký",
  "error",
  "page not found",
  "content not found",
]);

const FETCH_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7",
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "none",
  "Upgrade-Insecure-Requests": "1",
};

const STRIP_QUERY_PARAMS = [
  "mibextid",
  "rdid",
  "share_url",
  "ref",
  "_rdr",
  "paipv",
  "eav",
  "fs",
  "__cft__[0]",
  "__tn__",
];

function canonicalizeFacebookUrl(parsed: URL): URL {
  const clone = new URL(parsed.toString());
  const host = clone.hostname.toLowerCase();
  if (
    host === "m.facebook.com" ||
    host === "mbasic.facebook.com" ||
    host === "touch.facebook.com" ||
    host === "web.facebook.com" ||
    host === "facebook.com"
  ) {
    clone.hostname = "www.facebook.com";
  }
  for (const key of STRIP_QUERY_PARAMS) {
    clone.searchParams.delete(key);
  }
  return clone;
}

function isAllowedHost(hostname: string): boolean {
  return ALLOWED_HOSTS.has(hostname.toLowerCase());
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    );
}

function cleanTitle(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = decodeHtmlEntities(raw)
    .replace(/\s*[|\-–—]\s*Facebook.*$/i, "")
    .trim();
  if (!cleaned || GENERIC_TITLES.has(cleaned.toLowerCase())) {
    return undefined;
  }
  return cleaned;
}

function normalizeInput(rawInput: string): {
  directId?: string;
  url?: URL;
  error?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { error: "Vui lòng nhập link hoặc username Facebook." };
  }

  // Already a numeric UID
  if (/^\d{1,25}$/.test(trimmed)) {
    return { directId: trimmed };
  }

  // Plain username or @username (no spaces, no slashes)
  if (
    /^@?[a-zA-Z0-9._-]{2,100}$/.test(trimmed) &&
    !trimmed.includes("facebook.com") &&
    !trimmed.includes("fb.com") &&
    !trimmed.includes("fb.me")
  ) {
    const username = trimmed.replace(/^@/, "");
    try {
      return { url: new URL(`https://www.facebook.com/${username}`) };
    } catch {
      return { error: "Username Facebook không hợp lệ." };
    }
  }

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(withProtocol);
    if (!isAllowedHost(parsed.hostname)) {
      return {
        error:
          "Chỉ hỗ trợ đường dẫn Facebook (facebook.com, fb.com, fb.me) hoặc username/UID.",
      };
    }
    return { url: canonicalizeFacebookUrl(parsed) };
  } catch {
    return { error: "Định dạng URL không hợp lệ." };
  }
}

function isPostOrMediaUrl(url: URL): boolean {
  const path = url.pathname.toLowerCase();
  return (
    path.includes("/posts/") ||
    path.includes("/photo") ||
    path.includes("/photos/") ||
    path.includes("/permalink") ||
    path.includes("/story.php") ||
    path.includes("/reel/") ||
    path.includes("/videos/") ||
    path.includes("/watch") ||
    path.includes("/share/p/") ||
    path.includes("/share/v/") ||
    path.includes("/share/r/")
  );
}

function parseUidFromUrl(
  url: URL
): { uid: string; type: FbEntityType } | null {
  const path = url.pathname.replace(/\/+$/, "");
  const params = url.searchParams;

  // 1. profile.php?id=1000... or id=4
  const idParam = params.get("id");
  if (idParam && /^\d{1,25}$/.test(idParam) && !path.includes("permalink")) {
    return { uid: idParam, type: "profile" };
  }

  // 2. photo / post / watch query params
  const fbid = params.get("fbid");
  if (fbid && /^\d{4,25}$/.test(fbid)) {
    return {
      uid: fbid,
      type: path.toLowerCase().includes("photo") ? "photo" : "post",
    };
  }
  const storyFbid = params.get("story_fbid");
  if (storyFbid && /^\d{4,25}$/.test(storyFbid)) {
    return { uid: storyFbid, type: "post" };
  }
  const videoParam = params.get("v");
  if (videoParam && /^\d{4,25}$/.test(videoParam)) {
    return { uid: videoParam, type: "video" };
  }

  // 3. /people/<name>/<id>
  const peopleMatch = path.match(/^\/people\/[^/]+\/(\d{4,25})$/i);
  if (peopleMatch) {
    return { uid: peopleMatch[1], type: "profile" };
  }

  // 4. /groups/<id> (only when not pointing to a specific post inside the group)
  const groupPostMatch = path.match(
    /^\/groups\/[^/]+\/(?:posts|permalink)\/(\d{4,25})(?:\/|$)/i
  );
  if (groupPostMatch) {
    return { uid: groupPostMatch[1], type: "post" };
  }
  const groupMatch = path.match(/^\/groups\/(\d{4,25})(?:\/|$)/i);
  if (groupMatch && !path.includes("/posts/") && !path.includes("/permalink/")) {
    return { uid: groupMatch[1], type: "group" };
  }

  // 5. /events/<id>
  const eventMatch = path.match(/^\/events\/(\d{4,25})(?:\/|$)/i);
  if (eventMatch) {
    return { uid: eventMatch[1], type: "event" };
  }

  // 6. /pages/<name>/<id> or /p/<name>-<id>
  const pagesMatch = path.match(/^\/pages\/[^/]+\/(\d{4,25})(?:\/|$)/i);
  if (pagesMatch) {
    return { uid: pagesMatch[1], type: "page" };
  }
  const pMatch = path.match(/^\/p\/[^/]+-(\d{6,25})(?:\/|$)/i);
  if (pMatch) {
    return { uid: pMatch[1], type: "page" };
  }

  // 7. /reel/<id> or /videos/<id>
  const videoMatch = path.match(/\/(?:reel|videos)\/(\d{4,25})(?:\/|$)/i);
  if (videoMatch) {
    return { uid: videoMatch[1], type: "video" };
  }

  // 8. /posts/<numeric_id>
  const postMatch = path.match(/\/posts\/(\d{4,25})(?:\/|$)/i);
  if (postMatch) {
    return { uid: postMatch[1], type: "post" };
  }

  // 9. /photos/<album>/<photo_id>
  const photoMatch = path.match(/\/photos\/[^/]+\/(\d{5,25})(?:\/|$)/i);
  if (photoMatch) {
    return { uid: photoMatch[1], type: "photo" };
  }

  // 10. Direct numeric path: facebook.com/100012345678901
  const directPathMatch = path.match(/^\/(\d{1,25})$/);
  if (directPathMatch) {
    return { uid: directPathMatch[1], type: "profile" };
  }

  return null;
}

function firstMatch(html: string, regexes: RegExp[]): string | undefined {
  for (const regex of regexes) {
    const m = html.match(regex);
    if (m && m[1] && m[1] !== "0") {
      return m[1];
    }
  }
  return undefined;
}

function extractFromHtml(
  html: string,
  preferPost: boolean
): {
  uid?: string;
  ownerUid?: string;
  postId?: string;
  photoId?: string;
  type?: FbEntityType;
  name?: string;
} {
  // Extract title / og:title
  let name: string | undefined;
  const ogTitleMatch =
    html.match(
      /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i
    ) ||
    html.match(
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i
    );
  if (ogTitleMatch) {
    name = cleanTitle(ogTitleMatch[1]);
  }
  if (!name) {
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleMatch) {
      name = cleanTitle(titleMatch[1]);
    }
  }

  // Extract post/photo/owner IDs (supports both normal JSON and escaped \" JSON)
  const postId = firstMatch(html, [
    /"post_id"\s*:\s*"(\d{5,25})"/,
    /\\?"top_level_post_id\\?"\s*:\s*\\?"(\d{5,25})\\?"/,
    /\\?"tl_objid\\?"\s*:\s*\\?"(\d{5,25})\\?"/,
    /"subscription_target_id"\s*:\s*"(\d{5,25})"/,
    /\\?"throwback_story_fbid\\?"\s*:\s*\\?"(\d{5,25})\\?"/,
    /\\?"story_fbid\\?"\s*:\s*\\?"(\d{5,25})\\?"/,
  ]);

  const photoId = firstMatch(html, [
    /\\?"photo_id\\?"\s*:\s*\\?"(\d{5,25})\\?"/,
    /\\?"media_id\\?"\s*:\s*\\?"?(\d{5,25})\\?"?/,
  ]);

  const ownerUid = firstMatch(html, [
    /\\?"content_owner_id_new\\?"\s*:\s*\\?"(\d{5,25})\\?"/,
    /"userID"\s*:\s*"?(\d{5,25})"?/,
    /"owning_profile_id"\s*:\s*"?(\d{5,25})"?/,
    /"authorID"\s*:\s*"?(\d{5,25})"?/,
    /"pageID"\s*:\s*"?(\d{5,25})"?/,
    /"delegate_page_id"\s*:\s*"?(\d{5,25})"?/,
  ]);

  if (preferPost) {
    if (postId) {
      return {
        uid: postId,
        ownerUid,
        postId,
        photoId,
        type: "post",
        name,
      };
    }
    if (photoId) {
      return {
        uid: photoId,
        ownerUid,
        photoId,
        type: "photo",
        name,
      };
    }
    if (ownerUid) {
      return {
        uid: ownerUid,
        ownerUid,
        type: "profile",
        name,
      };
    }
  }

  // Profile / Page / Group / Event patterns
  const entityPatterns: Array<{ regex: RegExp; type: FbEntityType }> = [
    { regex: /fb:\/\/profile\/(\d{1,25})/i, type: "profile" },
    { regex: /fb:\/\/page\/(\d{1,25})/i, type: "page" },
    { regex: /fb:\/\/group\/(\d{1,25})/i, type: "group" },
    { regex: /fb:\/\/event\/(\d{1,25})/i, type: "event" },
    { regex: /"userID"\s*:\s*"?(\d{5,25})"?/, type: "profile" },
    { regex: /"selectedID"\s*:\s*"?(\d{5,25})"?/, type: "profile" },
    { regex: /"profile_id"\s*:\s*"?(\d{5,25})"?/, type: "profile" },
    { regex: /\\?"entity_id\\?"\s*:\s*\\?"(\d{5,25})\\?"/, type: "profile" },
    { regex: /"pageID"\s*:\s*"?(\d{5,25})"?/, type: "page" },
    { regex: /\\?"page_id\\?"\s*:\s*\\?"(\d{5,25})\\?"/, type: "page" },
    { regex: /"delegate_page_id"\s*:\s*"(\d{5,25})"/, type: "page" },
    { regex: /"delegate_page"\s*:\s*\{\s*"id"\s*:\s*"(\d{5,25})"/, type: "page" },
    { regex: /"profile_owner"\s*:\s*\{\s*"id"\s*:\s*"(\d{5,25})"/, type: "profile" },
    { regex: /"groupID"\s*:\s*"?(\d{5,25})"?/, type: "group" },
    { regex: /\\?"content_owner_id_new\\?"\s*:\s*\\?"(\d{5,25})\\?"/, type: "profile" },
    { regex: /"owning_profile_id"\s*:\s*"(\d{5,25})"/, type: "profile" },
    { regex: /"actor_id"\s*:\s*"?(\d{5,25})"?/, type: "profile" },
    { regex: /"userVanity"[^}]{0,200}"id"\s*:\s*"(\d{5,25})"/, type: "profile" },
    { regex: /profile_id=(\d{5,25})/, type: "profile" },
  ];

  for (const { regex, type } of entityPatterns) {
    const match = html.match(regex);
    if (match && match[1] && match[1] !== "0") {
      return { uid: match[1], type, name };
    }
  }

  return { name };
}

export async function getFacebookUid(rawInput: string): Promise<FbUidResult> {
  const input = rawInput.trim();
  const normalized = normalizeInput(input);

  if (normalized.error) {
    return {
      success: false,
      input,
      error: normalized.error,
    };
  }

  if (normalized.directId) {
    return {
      success: true,
      input,
      normalizedUrl: `https://www.facebook.com/${normalized.directId}`,
      uid: normalized.directId,
      type: "profile",
      method: "direct_id",
      profileUrl: `https://fb.com/${normalized.directId}`,
    };
  }

  const targetUrl = normalized.url!;
  const normalizedUrlStr = targetUrl.toString();

  // Fast path: UID is directly in the URL
  const parsedFromUrl = parseUidFromUrl(targetUrl);
  if (parsedFromUrl) {
    return {
      success: true,
      input,
      normalizedUrl: normalizedUrlStr,
      uid: parsedFromUrl.uid,
      type: parsedFromUrl.type,
      method: "url_parse",
      profileUrl: `https://fb.com/${parsedFromUrl.uid}`,
    };
  }

  // Server-side fetch to resolve vanity URL, pfbid posts/photos, or share links
  try {
    const response = await fetch(normalizedUrlStr, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(10000),
      headers: FETCH_HEADERS,
    });

    let effectiveUrl = targetUrl;
    // Check if redirect landed on a URL with numeric UID (common for /share/... links)
    try {
      const finalUrl = new URL(response.url);
      if (isAllowedHost(finalUrl.hostname)) {
        effectiveUrl = finalUrl;
        const parsedRedirect = parseUidFromUrl(finalUrl);
        if (parsedRedirect) {
          return {
            success: true,
            input,
            normalizedUrl: finalUrl.toString(),
            uid: parsedRedirect.uid,
            type: parsedRedirect.type,
            method: "redirect_parse",
            profileUrl: `https://fb.com/${parsedRedirect.uid}`,
          };
        }
      }
    } catch {
      // Ignore malformed redirect URL
    }

    const html = await response.text();
    const preferPost = isPostOrMediaUrl(effectiveUrl);
    const extracted = extractFromHtml(html, preferPost);

    if (extracted.uid) {
      return {
        success: true,
        input,
        normalizedUrl: response.url || normalizedUrlStr,
        uid: extracted.uid,
        ownerUid: extracted.ownerUid,
        postId: extracted.postId,
        photoId: extracted.photoId,
        name: extracted.name,
        type: extracted.type ?? "unknown",
        method: "html_parse",
        profileUrl: `https://fb.com/${extracted.uid}`,
      };
    }

    return {
      success: false,
      input,
      normalizedUrl: normalizedUrlStr,
      name: extracted.name,
      error:
        "Không tìm thấy UID công khai. Trang có thể đang ở chế độ riêng tư, không tồn tại hoặc Facebook yêu cầu đăng nhập.",
    };
  } catch (err) {
    const message =
      err instanceof Error && err.name === "TimeoutError"
        ? "Hết thời gian kết nối tới Facebook. Vui lòng thử lại."
        : "Không thể kết nối tới Facebook để phân tích link này.";
    return {
      success: false,
      input,
      normalizedUrl: normalizedUrlStr,
      error: message,
    };
  }
}
