"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { COMMUNITY_BOARDS } from "../../lib/boardConfig";
import { PRICE_CATEGORIES } from "../../lib/priceCategories";
import { useMemberSession } from "../../components/MemberSession";
import Glyph from "./Glyph";

const links = [
  ["/community", "커뮤니티"], ["/community/hotdeal", "핫딜"], ["/it", "IT 소식"],
  ["/community/review", "리뷰"], ["/scores", "부품 점수"], ["/prices", "가격비교"],
  ["/evaluate", "견적 계산"], ["/guides", "가이드"], ["/events", "행사 일정"],
];
const groups = [
  { title: "게시판", items: COMMUNITY_BOARDS.map(b => ["/community/" + b.slug, b.title]) },
  { title: "탐색", items: [...links.slice(2), ["/saved", "관심 상품"], ["/contact", "문의"]] },
  { title: "가격비교", items: PRICE_CATEGORIES.map(c => ["/prices/" + c.key, c.shortTitle]) },
];

export default function SiteHeader() {
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const { status } = useMemberSession();
  const loggedIn = status?.state === "ready" || status?.state === "nickname" || status?.state === "suspended";
  const active = path === "/" ? "/community" : path.startsWith("/products/") ? "/prices"
    : links.slice().reverse().find(([href]) => path === href || path.startsWith(href + "/"))?.[0];

  return <header className="relative z-40 border-b border-[#2a374b] bg-[#111927]">
    <div className="mx-auto flex max-w-[1224px] flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2 md:flex-nowrap md:gap-8 md:py-4">
      <Link href="/" prefetch={false} aria-label="블루딜 홈" className="flex items-center gap-2">
        <svg aria-hidden="true" viewBox="0 0 40 38" className="w-8 sm:w-10">
          <path fill="#347fff" d="M10 2h24c4 0 6 3 5 7l-4 17q-1 5-7 5H15l-12 7 2-7q-6-1-4-8L5 7q1-5 5-5Z"/>
          <path fill="#fff" d="M12 10h18l-1 4H11zm-2 9h13l-1 4H9z"/>
        </svg>
        <span className="text-[21px] font-black italic tracking-[-.06em] sm:text-[27px]">BLUE<span className="text-[#5b9fff]">DEAL</span></span>
      </Link>
      <form role="search" action="/community/search" method="get" className="order-last flex w-full items-center rounded-lg border border-[#344968] bg-[#0c1421] focus-within:border-blue-400 md:order-none md:max-w-[490px]">
        <input name="q" type="search" required maxLength={100} aria-label="최근 공개 글 검색" placeholder="게시글 제목, 작성자, 부품명 검색"
          className="min-w-0 flex-1 rounded-lg bg-transparent px-4 text-base placeholder:text-slate-400 md:text-sm" />
        <button aria-label="검색" className="grid w-12 place-items-center text-blue-300 hover:text-white"><Glyph name="search" size={21}/></button>
      </form>
      <nav aria-label="회원 메뉴" className="flex shrink-0 items-center gap-2 text-xs sm:gap-4 sm:text-sm">
        {loggedIn ? <Link href="/account" prefetch={false} className="bd-subtle max-w-[7rem] sm:max-w-[10rem]"><span className="truncate">{status.state === "ready" ? status.nickname : "내 계정"}</span></Link>
          : <><Link href="/login" prefetch={false} className="inline-flex min-h-11 items-center hover:text-blue-300">로그인</Link>
            <Link href="/signup" prefetch={false} className="inline-flex min-h-11 items-center text-slate-300 hover:text-blue-300">회원가입</Link></>}
        <Link href="/community/free/write" prefetch={false} className="bd-action hidden md:inline-flex"><Glyph name="write" size={16}/>글쓰기</Link>
      </nav>
    </div>
    <div className="border-t border-white/[.07]">
      <div className="relative mx-auto flex max-w-[1224px] items-center gap-2 px-4 md:gap-6">
        <details ref={menu} className="shrink-0" onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
        }} onKeyDown={event => {
          if (event.key === "Escape") {
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }
        }}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center text-slate-300 hover:text-white [&::-webkit-details-marker]:hidden" aria-label="전체 메뉴">
            <Glyph name="menu" size={22}/>
          </summary>
          <nav aria-label="전체 메뉴" onClick={event => { if ((event.target as Element).closest("a") && menu.current) menu.current.open = false; }}
            className="absolute left-3 right-3 top-full grid max-h-[65vh] grid-cols-2 gap-4 overflow-y-auto rounded-b-xl border border-[#33425b] bg-[#151f30] p-5 shadow-2xl sm:grid-cols-3 md:right-auto md:w-[660px]">
            {groups.map(group => <div key={group.title}><div className="mb-2 text-sm font-bold text-blue-300">{group.title}</div>
              {group.items.map(([href, title]) => <Link key={href} href={href} prefetch={false} className="bd-subtle flex">{title}</Link>)}
            </div>)}
          </nav>
        </details>
        <nav aria-label="주요 메뉴" className="flex min-w-0 flex-1 gap-5 overflow-x-auto [scrollbar-width:none] md:gap-7 [&::-webkit-scrollbar]:hidden">
          {links.map(([href, title]) => <Link key={href} href={href} prefetch={false} aria-current={active === href ? "page" : undefined}
            className={"flex min-h-12 shrink-0 items-center gap-1 border-b-[3px] pt-[3px] text-[15px] font-bold hover:text-blue-300 " +
              (active === href ? "border-[#438fff] text-[#78b4ff]" : "border-transparent text-slate-200")}>
            {title === "핫딜" && <Glyph name="fire" size={17} className="text-[#ff856c]"/>}{title}
          </Link>)}
        </nav>
        <Link href="/saved" prefetch={false} className="bd-subtle hidden lg:inline-flex"><Glyph name="bookmark" size={16}/>관심 상품</Link>
      </div>
    </div>
  </header>;
}
