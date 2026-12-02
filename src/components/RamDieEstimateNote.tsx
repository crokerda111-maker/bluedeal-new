import type { RamDieEstimate } from "../lib/prebuiltPartRating";

export default function RamDieEstimateNote({ estimate }: { estimate: RamDieEstimate }) {
  return <p data-ram-die-estimate className="mt-1 text-xs leading-5 text-white/85">
    <strong>{estimate.chip}일 가능성이 높습니다.</strong>{" "}{estimate.evidence}{" "}
    <a className="text-cyan-200 underline underline-offset-4" href={estimate.source} target="_blank" rel="noopener noreferrer">
      추정 근거<span className="sr-only"> (새 창)</span>
    </a>
  </p>;
}
