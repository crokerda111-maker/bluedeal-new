import type { RamDieEstimate } from "../lib/prebuiltPartRating";

export default function RamDieEstimateNote({ estimate }: { estimate: RamDieEstimate }) {
  return <p data-ram-die-estimate className="mt-1 text-xs leading-5 text-white/85">
    <strong>다이 추정 · {estimate.chip}</strong>{" "}{estimate.evidence}{" "}
    출고 IC가 확인되지 않아 구성 평가에는 반영하지 않습니다.{" "}
    <a className="text-cyan-200 underline underline-offset-4" href={estimate.source} target="_blank" rel="noopener noreferrer">
      추정 근거<span className="sr-only"> (새 창)</span>
    </a>
  </p>;
}
