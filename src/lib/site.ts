import type { Metadata } from "next";

export const SITE_URL = "https://bluedeal.co.kr";
export const SITE_NAME = "BLUEDEAL";
export const SITE_DESCRIPTION = "PC 하드웨어를 좋아하는 사람들이 모여 조립과 오버클럭을 묻고, 사용기와 핫딜을 나눕니다. IT 소식과 부품별 점수, 가격 변동도 함께 확인하세요.";

export function pageMetadata(title: string, description: string, path?: string, noIndex = false, follow?: boolean): Metadata {
  return {
    title,
    description,
    // Clear a parent list's canonical on write/private pages with no public path.
    alternates: { canonical: path ?? null },
    openGraph: { title, description, siteName: SITE_NAME, locale: "ko_KR", type: "website", images: [{ url: `${SITE_URL}/opengraph-image`, width: 1200, height: 630, alt: "블루딜 하드웨어 커뮤니티와 핫딜" }], ...(path ? { url: path } : {}) },
    twitter: { card: "summary_large_image", title, description, images: [`${SITE_URL}/opengraph-image`] },
    robots: { index: !noIndex && process.env.VERCEL_ENV !== "preview", follow: follow ?? !noIndex },
  };
}
