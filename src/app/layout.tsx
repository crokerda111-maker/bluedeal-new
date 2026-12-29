import "./globals.css";
import SiteHeader from "./_components/SiteHeader";
import SiteFooter from "./_components/SiteFooter";
import { SiteAnalytics } from "./_components/SiteAnalytics";
import { MemberSession } from "../components/MemberSession";
import { memberLoginEnabled } from "../lib/memberWrite";
import { pageMetadata, SITE_DESCRIPTION, SITE_URL } from "../lib/site";

export const metadata = {
  ...pageMetadata("블루딜 | PC 하드웨어 커뮤니티와 핫딜", SITE_DESCRIPTION),
  metadataBase: new URL(SITE_URL),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-[#0c111a] text-white">
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-cyan-200 focus:px-4 focus:py-3 focus:text-slate-950">본문으로 바로가기</a>
        <div className="relative flex min-h-screen flex-col">
          <MemberSession enabled={memberLoginEnabled()}>
            <SiteHeader />
            <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1224px] flex-1 scroll-mt-32 px-4 py-5 sm:py-6 md:scroll-mt-24">{children}</main>
            <SiteFooter />
          </MemberSession>
        </div>
        <SiteAnalytics />
      </body>
    </html>
  );
}
