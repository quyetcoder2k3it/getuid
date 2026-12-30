import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://id.top1smm.vn";
const SITE_NAME = "Get ID By Top1Smm.Vn";
const PAGE_TITLE =
  "Công Cụ Lấy ID Facebook | Check ID | Find ID | Tìm UID | Look up Facebook ID";
const PAGE_DESCRIPTION =
  "Free tool to find Facebook ID / UID — Công cụ miễn phí giúp lấy UID Facebook của bạn bè, group, fanpage, bài viết, video, ảnh chỉ với 1 click. Check ID, Find ID, Look Up Facebook ID không cần đăng nhập.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  keywords: [
    "Tìm ID Facebook",
    "lấy UID Facebook",
    "check ID Facebook",
    "Find Facebook ID",
    "Look Up Facebook ID",
    "Get Facebook ID",
    "Facebook UID Finder",
    "Facebook ID Lookup",
    "Lấy ID bài viết",
    "Lấy ID trang cá nhân",
    "Lấy ID page",
    "Lấy ID group",
    "Lấy ID Video",
    "Lấy ID ảnh",
  ],
  authors: [{ name: "Top1Smm.Vn", url: "https://top1smm.vn/" }],
  creator: "Top1Smm.Vn",
  publisher: "Top1Smm.Vn",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  alternates: {
    canonical: `${SITE_URL}/`,
  },
  openGraph: {
    locale: "vi_VN",
    type: "website",
    title: PAGE_TITLE,
    description:
      "Find Facebook ID / Look Up Facebook UID — Công cụ miễn phí giúp lấy UID Facebook bạn bè, group, fanpage, bài viết, video, ảnh chỉ với 1 click. Không cần đăng nhập.",
    url: `${SITE_URL}/`,
    siteName: SITE_NAME,
    images: [
      {
        url: `${SITE_URL}/og-image.png`,
        width: 1200,
        height: 630,
        alt: PAGE_TITLE,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: PAGE_TITLE,
    description:
      "Find Facebook ID / Look Up UID — Công cụ miễn phí lấy UID Facebook chỉ với 1 click. Không cần đăng nhập.",
    images: [`${SITE_URL}/og-image.png`],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: SITE_NAME,
      description: PAGE_DESCRIPTION,
      inLanguage: "vi-VN",
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#webapp`,
      name: PAGE_TITLE,
      url: `${SITE_URL}/`,
      description: PAGE_DESCRIPTION,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "All",
      inLanguage: "vi-VN",
      isAccessibleForFree: true,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "VND",
      },
      publisher: {
        "@type": "Organization",
        name: "Top1Smm.Vn",
        url: "https://top1smm.vn/",
      },
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      mainEntity: [
        {
          "@type": "Question",
          name: "Công cụ có miễn phí và giới hạn số lần sử dụng không?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Hoàn toàn miễn phí và không giới hạn số lần sử dụng. Bạn không cần đăng ký hay đăng nhập tài khoản.",
          },
        },
        {
          "@type": "Question",
          name: "UID Facebook là gì và dùng để làm gì?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "UID (User ID) là mã định danh dạng số duy nhất mà Facebook cấp cho mỗi tài khoản cá nhân, Fanpage, Nhóm (Group), Bài viết hoặc Sự kiện.",
          },
        },
        {
          "@type": "Question",
          name: "Công cụ hỗ trợ những định dạng link nào?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Hỗ trợ hầu hết các dạng link Facebook: trang cá nhân, fanpage, group, bài viết (pfbid), video, reel, ảnh, link chia sẻ và username.",
          },
        },
      ],
    },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${geistSans.variable} ${geistMono.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body>
        <AntdRegistry>{children}</AntdRegistry>
      </body>
    </html>
  );
}
