"use client";

import { useState } from "react";
import { pricePerformance } from "../../lib/componentScores";

type Option = { id: string; name: string };
const normalize = (name: string) => name.normalize("NFKC").replace(/[\s-]/g, "").toLowerCase();

export function ScorePicker({ options, first, second, profile, resolution }: {
  options: Option[]; first: string; second: string; profile: string; resolution: string;
}) {
  const [query, setQuery] = useState("");
  const [left, setLeft] = useState(first);
  const [right, setRight] = useState(second);
  const matches = options.filter(o => normalize(o.name).includes(normalize(query)));
  const select = (value: string, setValue: (id: string) => void, name: string, label: string) =>
    <label className="block min-w-0 flex-1 text-sm font-semibold text-slate-300">{label}
      <select name={name} value={value} required={name === "product"} onChange={event => setValue(event.target.value)}
        className="mt-2 block w-full truncate rounded-lg border border-[#384861] bg-[#0d1522] px-3 text-white">
        <option value="">{name === "product" ? "모델 선택" : "한 개만 보기"}</option>
        {options.filter(o => o.id === value || matches.includes(o)).map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </label>;
  return <form action="/scores" className="bd-surface p-4 sm:p-5">
    <input type="hidden" name="profile" value={profile}/>
    <input type="hidden" name="resolution" value={resolution}/>
    <div className="flex flex-wrap items-center gap-3">
      <input type="search" placeholder="모델명으로 선택 목록 좁히기" aria-label="모델 필터" maxLength={80} value={query}
        onChange={event => setQuery(event.target.value)} className="w-full max-w-sm rounded-lg border border-[#384861] bg-[#0d1522] px-3 text-sm"/>
      <span aria-live="polite" className="text-sm text-slate-400">{matches.length ? matches.length + "개 항목" : "검색 결과 없음"}{query && " · 선택한 항목 유지"}</span>
    </div>
    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
      {select(left, setLeft, "product", "기준 부품")}
      {select(right, setRight, "compare", "비교할 부품")}
      <button className="bd-action" disabled={!left || left === right}>점수 보기</button>
    </div>
    {left && left === right && <p className="mt-2 text-sm text-amber-200">서로 다른 부품을 선택하세요.</p>}
  </form>;
}

export function ValueComparison({ rows }: { rows: { name: string; ratio: number; price: number | null }[] }) {
  const [inputs, setInputs] = useState(() => rows.map(r => r.price?.toString() ?? ""));
  const values = rows.map((r, i) => pricePerformance(r.ratio, /^\d{1,9}$/.test(inputs[i]) ? Number(inputs[i]) : 0));
  const [a, b] = values;
  return <section className="bd-surface p-5">
    <h2 className="text-lg font-bold">내 구매가로 가성비 계산</h2>
    <p className="mt-2 text-sm leading-6 text-slate-300">게임 성능 점수를 배송비 포함 가격으로 나눠 10만 원당 점수로 표시합니다. 가격을 바꿔도 성능 점수는 그대로입니다. 입력값은 저장되지 않습니다.</p>
    <div className="mt-4 grid gap-4 sm:grid-cols-2">{rows.map((row, i) =>
      <label className="min-w-0 text-sm" key={row.name + i}>
        <span className="block truncate">{row.name}</span>
        <span className="mt-2 flex items-center gap-3">
          <input inputMode="numeric" placeholder="실구매가 (원)" value={inputs[i]} maxLength={12}
            onChange={event => { const v = event.target.value.replaceAll(",", "").trim(); if (/^\d{0,9}$/.test(v)) setInputs(inputs.map((x,j) => i === j ? v : x)); }}
            className="w-36 min-w-0 rounded-lg border border-[#384861] bg-[#0d1522] px-3 text-base"/>
          <output className="text-blue-300">{values[i] ? values[i]!.toFixed(3) + "점 / 10만 원" : "가격 입력 필요"}</output>
        </span>
      </label>)}</div>
    {a && b && <p aria-live="polite" className="mt-4 text-sm text-teal-200">{a === b ? "두 부품의 가격 대비 성능이 같습니다." :
      (a > b ? "첫 번째" : "두 번째") + " 부품의 가격 대비 성능이 " + ((Math.max(a,b) / Math.min(a,b) - 1) * 100).toFixed(1) + "% 높습니다."}</p>}
  </section>;
}
