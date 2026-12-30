import type { Metadata } from "next";
import { Suspense } from "react";
import TikTokPageApp from "@/components/TikTokPageApp";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://id.top1smm.vn";
const TITLE =
  "Công Cụ Check TikTok | Lấy UID, SecUID, Video ID & Thông Tin Kênh TikTok";
const DESCRIPTION =
  "Công cụ miễn phí giúp lấy User ID (UID), SecUID, Video ID, thống kê Follower, Lượt xem, Lượt thích, Bình luận của kênh & video TikTok chỉ với 1 click. Không cần đăng nhập.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "Check TikTok",
    "Lấy UID TikTok",
    "Lấy SecUID TikTok",
    "Lấy Video ID TikTok",
    "Find TikTok User ID",
    "TikTok ID Lookup",
    "Check thông tin kênh TikTok",
  ],
  alternates: {
    canonical: `${SITE_URL}/tiktok`,
  },
  openGraph: {
    locale: "vi_VN",
    type: "website",
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/tiktok`,
    siteName: "Get ID By Top1Smm.Vn",
    images: [
      {
        url: `${SITE_URL}/og-image.png`,
        width: 1200,
        height: 630,
        alt: TITLE,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [`${SITE_URL}/og-image.png`],
  },
};

export default function TikTokPage() {
  return (
    <Suspense fallback={null}>
      <TikTokPageApp />
    </Suspense>
  );
}
