import Link from "next/link";
import Glyph from "./Glyph";

export default function ScoreLink() {
  return <Link href="/scores" prefetch={false}
    className="group relative isolate flex min-h-[140px] items-center overflow-hidden rounded-xl border border-[#3561a0] bg-[linear-gradient(112deg,#153164,#1d469b)] px-5">
    <div className="relative z-10">
      <span className="text-xs font-bold tracking-wide text-blue-200">블루딜 부품 평가</span>
      <h2 className="mt-1 text-xl font-extrabold tracking-tight sm:text-[22px]">내 부품은 몇 점?</h2>
      <span className="mt-3 flex items-center gap-2 text-sm font-medium text-blue-100">모델별 비교 <Glyph name="arrow" size={16} className="motion-safe:transition-transform group-hover:translate-x-1"/></span>
    </div>
    <svg aria-hidden="true" viewBox="0 0 190 150" className="absolute -right-1 h-full w-[47%]">
      <defs>
        <linearGradient id="die" x2=".8" y2=".9"><stop stopColor="#a3f7ff"/><stop offset=".47" stopColor="#438bff"/><stop offset="1" stopColor="#3758f0"/></linearGradient>
        <linearGradient id="plate" x2="1" y2=".4"><stop stopColor="#489bff"/><stop offset="1" stopColor="#153dbe"/></linearGradient>
      </defs>
      <g fill="none" stroke="#599fff" strokeWidth="1.4" opacity=".55">
        <path d="M-10 137l62-34m-9 57 49-27v-21M0 25l50 28m-35-62v21l49 28m64 4 72-40m0 18-52 29m0 47 50 27m-70-15 48 26v22M90-10v24l22 12"/>
        <path d="M190 71h-33l-7 6m-129 53 38-21m52 46v-20l15-8M40 1l34 20v12"/>
      </g>
      <path fill="#0d2a71" d="m25 91 73 42 73-42-73-41z"/>
      <g strokeLinejoin="round">
        {[19, 8, 0].map(offset => <g key={offset} transform={"translate(0 " + offset + ")"}>
          <path fill="#2146c4" stroke="#81cfff" d="M32 65v9l65 38 66-38v-9"/>
          <path fill="url(#plate)" stroke="#90d8ff" strokeWidth="1.6" d="m32 65 65 38 66-38-66-38z"/>
        </g>)}
        <path fill="#102f9b" stroke="#6fb6ff" d="M53 65v6l44 25 44-25v-6"/>
        <path fill="url(#die)" stroke="#d3fbff" strokeWidth="2" d="m53 65 44-25 44 25-44 25z"/>
        <path fill="white" d="m76 66 6-4 10 6 20-12 7 4-27 16z"/>
        {Array.from({ length: 10 }, (_, i) => <path key={i} d={"M" + (40 + 5.5*i) + " " + (96 + 3.2*i) + "l-6 3m" + (127 - i*11) + " -3 6 3"} stroke="#81e1ff" strokeWidth="2"/>)}
      </g>
      <path stroke="#b4f8ff" strokeWidth="2" d="M50 19v14m-7-7h14m95 83v12m-6-6h12"/>
    </svg>
  </Link>;
}
