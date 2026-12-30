export type TikTokEntityType = "profile" | "video" | "photo" | "live" | "unknown";

export interface TikTokUserInfo {
  uid: string;
  secUid?: string;
  username: string;
  nickname?: string;
  avatar?: string;
  bio?: string;
  verified?: boolean;
  privateAccount?: boolean;
  region?: string;
  profileUrl: string;
  stats?: {
    followers: number;
    following: number;
    likes: number;
    videos: number;
    friends?: number;
  };
}

export interface TikTokVideoInfo {
  videoId: string;
  desc?: string;
  cover?: string;
  region?: string;
  duration?: number;
  createTime?: number;
  videoUrl: string;
  playUrl?: string;
  hdPlayUrl?: string;
  wmPlayUrl?: string;
  musicUrl?: string;
  images?: string[];
  music?: {
    id?: string;
    title?: string;
    author?: string;
  };
  stats?: {
    views: number;
    likes: number;
    comments: number;
    shares: number;
    saves?: number;
    downloads?: number;
  };
}

export interface TikTokCheckResult {
  success: boolean;
  input: string;
  normalizedUrl?: string;
  type?: TikTokEntityType;
  id?: string;
  user?: TikTokUserInfo;
  video?: TikTokVideoInfo;
  error?: string;
}

const ALLOWED_TIKTOK_HOSTS = new Set([
  "tiktok.com",
  "www.tiktok.com",
  "m.tiktok.com",
  "vt.tiktok.com",
  "vm.tiktok.com",
  "t.tiktok.com",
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

function isAllowedHost(hostname: string): boolean {
  return ALLOWED_TIKTOK_HOSTS.has(hostname.toLowerCase());
}

function normalizeTikTokInput(rawInput: string): {
  url?: URL;
  error?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { error: "Vui lòng nhập link TikTok hoặc @username." };
  }

  // Plain @username or username (no slashes, not a domain)
  if (
    /^@?[a-zA-Z0-9._]{2,50}$/.test(trimmed) &&
    !trimmed.toLowerCase().includes("tiktok.com")
  ) {
    const username = trimmed.replace(/^@/, "");
    return { url: new URL(`https://www.tiktok.com/@${username}`) };
  }

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(withProtocol);
    if (!isAllowedHost(parsed.hostname)) {
      return {
        error:
          "Chỉ hỗ trợ đường dẫn TikTok (tiktok.com, vt.tiktok.com, vm.tiktok.com) hoặc @username.",
      };
    }
    return { url: parsed };
  } catch {
    return { error: "Định dạng link TikTok không hợp lệ." };
  }
}

function parseUrlStructure(url: URL): {
  type: TikTokEntityType;
  username?: string;
  videoId?: string;
  isShortLink?: boolean;
} {
  const host = url.hostname.toLowerCase();
  if (host === "vt.tiktok.com" || host === "vm.tiktok.com" || host === "t.tiktok.com") {
    return { type: "unknown", isShortLink: true };
  }

  const path = url.pathname.replace(/\/+$/, "");

  // /@username/video/1234567890 or /photo/1234567890
  const videoMatch = path.match(/^\/@([^/]+)\/(video|photo)\/(\d{5,25})/i);
  if (videoMatch) {
    return {
      type: videoMatch[2].toLowerCase() === "photo" ? "photo" : "video",
      username: videoMatch[1],
      videoId: videoMatch[3],
    };
  }

  // /@username/live
  const liveMatch = path.match(/^\/@([^/]+)\/live/i);
  if (liveMatch) {
    return { type: "live", username: liveMatch[1] };
  }

  // /@username
  const profileMatch = path.match(/^\/@([^/]+)$/);
  if (profileMatch) {
    return { type: "profile", username: profileMatch[1] };
  }

  // /v/1234567890.html or /embed/v2/1234567890
  const shortVideoMatch = path.match(/\/(?:v|embed\/v2)\/(\d{5,25})/i);
  if (shortVideoMatch) {
    return { type: "video", videoId: shortVideoMatch[1] };
  }

  return { type: "unknown" };
}

function toNum(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/**
 * TikTok's legacy 32-bit signed `stats.heartCount` overflows to negative
 * for accounts with > 2.14B likes (e.g. @khaby.lame). Prefer `statsV2`
 * string values and fall back to unsigned 32-bit conversion when negative.
 */
function toSafeCount(v2: unknown, v1: unknown): number {
  if (v2 !== undefined && v2 !== null && v2 !== "") {
    const n2 = Number(v2);
    if (Number.isFinite(n2) && n2 >= 0) return n2;
  }
  const n1 = Number(v1);
  if (!Number.isFinite(n1)) return 0;
  return n1 < 0 ? n1 + 4294967296 : n1;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractRehydrationScope(html: string): Record<string, any> | null {
  const match = html.match(
    /<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/
  );
  if (!match?.[1]) return null;
  try {
    const parsed = JSON.parse(match[1]);
    return parsed?.["__DEFAULT_SCOPE__"] ?? null;
  } catch {
    return null;
  }
}

async function fetchPublicProfile(
  username: string
): Promise<TikTokUserInfo | undefined> {
  const cleanUser = username.replace(/^@/, "").trim();
  if (!cleanUser) return undefined;
  try {
    const res = await fetch(`https://www.tiktok.com/@${cleanUser}`, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(10000),
      headers: FETCH_HEADERS,
    });
    const html = await res.text();
    const scope = extractRehydrationScope(html);
    const userInfo = scope?.["webapp.user-detail"]?.userInfo;
    if (!userInfo?.user?.id) return undefined;

    const u = userInfo.user;
    const s = userInfo.stats || {};
    const s2 = userInfo.statsV2 || {};
    const finalUsername = u.uniqueId || cleanUser;

    return {
      uid: String(u.id),
      secUid: u.secUid || undefined,
      username: finalUsername,
      nickname: u.nickname || undefined,
      avatar: u.avatarMedium || u.avatarLarger || u.avatarThumb || undefined,
      bio: u.signature || undefined,
      verified: Boolean(u.verified),
      privateAccount: Boolean(u.privateAccount),
      region: u.region || undefined,
      profileUrl: `https://www.tiktok.com/@${finalUsername}`,
      stats: {
        followers: toSafeCount(s2.followerCount, s.followerCount),
        following: toSafeCount(s2.followingCount, s.followingCount),
        likes: toSafeCount(s2.heartCount ?? s2.heart, s.heartCount ?? s.heart),
        videos: toSafeCount(s2.videoCount, s.videoCount),
        friends:
          s2.friendCount !== undefined || s.friendCount !== undefined
            ? toSafeCount(s2.friendCount, s.friendCount)
            : undefined,
      },
    };
  } catch {
    return undefined;
  }
}

async function fetchFromTikWM(
  targetUrl: string,
  rawInput: string
): Promise<TikTokCheckResult | null> {
  try {
    const res = await fetch(
      `https://www.tikwm.com/api/?url=${encodeURIComponent(targetUrl)}&hd=1`,
      {
        method: "GET",
        signal: AbortSignal.timeout(12000),
        headers: {
          Accept: "application/json",
          "User-Agent": FETCH_HEADERS["User-Agent"],
        },
      }
    );

    if (!res.ok) return null;
    const json = await res.json();
    if (json?.code !== 0 || !json?.data?.id) return null;

    const d = json.data;
    const author = d.author || {};
    const musicInfo = d.music_info || {};
    const images: string[] | undefined =
      Array.isArray(d.images) && d.images.length > 0 ? d.images : undefined;
    const videoType: TikTokEntityType = images ? "photo" : "video";
    const username = author.unique_id || "";
    const videoId = String(d.id);

    // Enrich with full profile (secUid + channel stats) when username is available
    const profileEnrich = username
      ? await fetchPublicProfile(username)
      : undefined;

    const user: TikTokUserInfo | undefined = profileEnrich
      ? {
          ...profileEnrich,
          uid: profileEnrich.uid || (author.id ? String(author.id) : ""),
          nickname: profileEnrich.nickname || author.nickname || undefined,
          avatar: profileEnrich.avatar || author.avatar || undefined,
        }
      : author.id || username
        ? {
            uid: author.id ? String(author.id) : "",
            username,
            nickname: author.nickname || undefined,
            avatar: author.avatar || undefined,
            profileUrl: username
              ? `https://www.tiktok.com/@${username}`
              : targetUrl,
          }
        : undefined;

    const canonicalVideoUrl = username
      ? `https://www.tiktok.com/@${username}/${videoType === "photo" ? "photo" : "video"}/${videoId}`
      : targetUrl;

    return {
      success: true,
      input: rawInput,
      normalizedUrl: canonicalVideoUrl,
      type: videoType,
      id: videoId,
      user,
      video: {
        videoId,
        desc: d.title || undefined,
        cover: d.origin_cover || d.cover || undefined,
        region: d.region || undefined,
        duration: d.duration !== undefined ? toNum(d.duration) : undefined,
        createTime:
          d.create_time !== undefined ? toNum(d.create_time) : undefined,
        videoUrl: canonicalVideoUrl,
        playUrl: d.play || undefined,
        hdPlayUrl: d.hdplay || undefined,
        wmPlayUrl: d.wmplay || undefined,
        musicUrl: d.music || musicInfo.play || undefined,
        images,
        music:
          musicInfo.title || musicInfo.id
            ? {
                id: musicInfo.id ? String(musicInfo.id) : undefined,
                title: musicInfo.title || undefined,
                author: musicInfo.author || undefined,
              }
            : undefined,
        stats: {
          views: toNum(d.play_count),
          likes: toNum(d.digg_count),
          comments: toNum(d.comment_count),
          shares: toNum(d.share_count),
          saves:
            d.collect_count !== undefined ? toNum(d.collect_count) : undefined,
          downloads:
            d.download_count !== undefined
              ? toNum(d.download_count)
              : undefined,
        },
      },
    };
  } catch {
    return null;
  }
}

export async function checkTikTok(rawInput: string): Promise<TikTokCheckResult> {
  const input = rawInput.trim();
  const normalized = normalizeTikTokInput(input);

  if (normalized.error || !normalized.url) {
    return {
      success: false,
      input,
      error: normalized.error || "Link TikTok không hợp lệ.",
    };
  }

  const targetUrl = normalized.url.toString();
  const initialStructure = parseUrlStructure(normalized.url);

  // Fast & rich path via TikWM for video/photo/short links
  if (
    initialStructure.type === "video" ||
    initialStructure.type === "photo" ||
    initialStructure.isShortLink
  ) {
    const tikwmResult = await fetchFromTikWM(targetUrl, input);
    if (tikwmResult) {
      return tikwmResult;
    }
  }

  try {
    const response = await fetch(targetUrl, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(12000),
      headers: FETCH_HEADERS,
    });

    let effectiveUrl = normalized.url;
    try {
      const finalUrl = new URL(response.url);
      if (isAllowedHost(finalUrl.hostname)) {
        effectiveUrl = finalUrl;
      }
    } catch {
      // Keep original URL
    }

    const urlInfo = parseUrlStructure(effectiveUrl);

    // If a short link resolved to a video/photo and TikWM wasn't tried on the resolved URL yet
    if (
      (urlInfo.type === "video" || urlInfo.type === "photo") &&
      effectiveUrl.toString() !== targetUrl
    ) {
      const tikwmResolved = await fetchFromTikWM(effectiveUrl.toString(), input);
      if (tikwmResolved) return tikwmResolved;
    }

    const html = await response.text();
    const scope = extractRehydrationScope(html);

    // 1. Video / Photo detail from TikTok HTML
    const videoDetail = scope?.["webapp.video-detail"];
    const item = videoDetail?.itemInfo?.itemStruct;
    if (item && item.id) {
      const author = item.author || {};
      const authorStats = item.authorStats || {};
      const stats = item.stats || {};
      const music = item.music || {};
      const username = author.uniqueId || urlInfo.username || "";
      const videoType: TikTokEntityType =
        urlInfo.type === "photo" || item.imagePost ? "photo" : "video";

      return {
        success: true,
        input,
        normalizedUrl: effectiveUrl.toString(),
        type: videoType,
        id: String(item.id),
        user: author.id
          ? {
              uid: String(author.id),
              secUid: author.secUid || undefined,
              username,
              nickname: author.nickname || undefined,
              avatar:
                author.avatarMedium ||
                author.avatarLarger ||
                author.avatarThumb ||
                undefined,
              bio: author.signature || undefined,
              verified: Boolean(author.verified),
              privateAccount: Boolean(author.privateAccount),
              profileUrl: username
                ? `https://www.tiktok.com/@${username}`
                : effectiveUrl.toString(),
              stats:
                authorStats.followerCount !== undefined
                  ? {
                      followers: toNum(authorStats.followerCount),
                      following: toNum(authorStats.followingCount),
                      likes: toNum(
                        authorStats.heartCount ?? authorStats.heart
                      ),
                      videos: toNum(authorStats.videoCount),
                      friends:
                        authorStats.friendCount !== undefined
                          ? toNum(authorStats.friendCount)
                          : undefined,
                    }
                  : undefined,
            }
          : undefined,
        video: {
          videoId: String(item.id),
          desc: item.desc || undefined,
          cover:
            item.video?.cover ||
            item.video?.originCover ||
            item.imagePost?.cover?.imageURL?.urlList?.[0] ||
            undefined,
          duration:
            item.video?.duration !== undefined
              ? toNum(item.video.duration)
              : undefined,
          createTime:
            item.createTime !== undefined ? toNum(item.createTime) : undefined,
          videoUrl: username
            ? `https://www.tiktok.com/@${username}/${videoType === "photo" ? "photo" : "video"}/${item.id}`
            : effectiveUrl.toString(),
          music:
            music.title || music.id
              ? {
                  id: music.id ? String(music.id) : undefined,
                  title: music.title || undefined,
                  author: music.authorName || undefined,
                }
              : undefined,
          stats: {
            views: toNum(stats.playCount),
            likes: toNum(stats.diggCount),
            comments: toNum(stats.commentCount),
            shares: toNum(stats.shareCount),
            saves:
              stats.collectCount !== undefined
                ? toNum(stats.collectCount)
                : undefined,
          },
        },
      };
    }

    // 2. Profile detail
    const userDetail = scope?.["webapp.user-detail"];
    const userInfo = userDetail?.userInfo;
    if (userInfo?.user?.id) {
      const u = userInfo.user;
      const s = userInfo.stats || {};
      const s2 = userInfo.statsV2 || {};
      const username = u.uniqueId || urlInfo.username || "";

      return {
        success: true,
        input,
        normalizedUrl: effectiveUrl.toString(),
        type: urlInfo.type === "live" ? "live" : "profile",
        id: String(u.id),
        user: {
          uid: String(u.id),
          secUid: u.secUid || undefined,
          username,
          nickname: u.nickname || undefined,
          avatar:
            u.avatarMedium || u.avatarLarger || u.avatarThumb || undefined,
          bio: u.signature || undefined,
          verified: Boolean(u.verified),
          privateAccount: Boolean(u.privateAccount),
          region: u.region || undefined,
          profileUrl: `https://www.tiktok.com/@${username}`,
          stats: {
            followers: toSafeCount(s2.followerCount, s.followerCount),
            following: toSafeCount(s2.followingCount, s.followingCount),
            likes: toSafeCount(
              s2.heartCount ?? s2.heart,
              s.heartCount ?? s.heart
            ),
            videos: toSafeCount(s2.videoCount, s.videoCount),
            friends:
              s2.friendCount !== undefined || s.friendCount !== undefined
                ? toSafeCount(s2.friendCount, s.friendCount)
                : undefined,
          },
        },
      };
    }

    // 3. Fallback for video URLs: enrich with oEmbed + public author profile
    if (urlInfo.videoId) {
      const [oembedData, profileData] = await Promise.all([
        fetch(
          `https://www.tiktok.com/oembed?url=${encodeURIComponent(effectiveUrl.toString())}`,
          { signal: AbortSignal.timeout(8000) }
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        urlInfo.username
          ? fetchPublicProfile(urlInfo.username)
          : Promise.resolve(undefined),
      ]);

      const username =
        profileData?.username ||
        urlInfo.username ||
        (typeof oembedData?.author_unique_id === "string"
          ? oembedData.author_unique_id
          : "");

      const user: TikTokUserInfo | undefined =
        profileData ||
        (username
          ? {
              uid: "",
              username,
              nickname: oembedData?.author_name || undefined,
              profileUrl:
                oembedData?.author_url || `https://www.tiktok.com/@${username}`,
            }
          : undefined);

      return {
        success: true,
        input,
        normalizedUrl: effectiveUrl.toString(),
        type: urlInfo.type === "photo" ? "photo" : "video",
        id: urlInfo.videoId,
        user,
        video: {
          videoId: urlInfo.videoId,
          desc: oembedData?.title || undefined,
          cover: oembedData?.thumbnail_url || undefined,
          videoUrl: effectiveUrl.toString(),
        },
      };
    }

    return {
      success: false,
      input,
      normalizedUrl: effectiveUrl.toString(),
      error:
        "Không tìm thấy thông tin TikTok công khai. Tài khoản/video có thể đã bị xóa, đặt riêng tư hoặc sai đường dẫn.",
    };
  } catch (err) {
    const message =
      err instanceof Error && err.name === "TimeoutError"
        ? "Hết thời gian kết nối tới TikTok. Vui lòng thử lại."
        : "Không thể kết nối tới TikTok để kiểm tra link này.";
    return {
      success: false,
      input,
      normalizedUrl: targetUrl,
      error: message,
    };
  }
}
