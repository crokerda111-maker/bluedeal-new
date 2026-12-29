"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { COMMUNITY_BOARDS } from "../../lib/boardConfig";

const boards = [
  { href: "/community", title: "전체" },
  ...COMMUNITY_BOARDS.map(({ slug, title }) => ({ href: "/community/" + slug, title })),
];

export default function BoardTabs() {
  const path = usePathname();
  if (path === "/community/search") return null;

  return (
    <nav aria-label="커뮤니티 게시판" className="bd-scroll-row flex overflow-x-auto border-b border-[#29364a] text-sm">
      {boards.map(({ href, title }) => {
        const active = path === href || (href !== "/community" && path.startsWith(href + "/"));
        return (
          <Link key={href} href={href} prefetch={false} aria-current={active ? "page" : undefined}
            className={"inline-flex min-h-11 shrink-0 items-center border-b-2 px-3 font-semibold outline-offset-[-3px] sm:px-4 " +
              (active ? "border-[#5da9ff] text-[#82bdff]" : "border-transparent text-slate-300 hover:bg-white/5 hover:text-white")}>
            {title}
          </Link>
        );
      })}
    </nav>
  );
}
