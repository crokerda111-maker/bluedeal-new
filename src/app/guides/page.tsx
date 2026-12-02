import GuideCards from "../../components/GuideCards";
import { pageMetadata } from "../../lib/site";

export const metadata = pageMetadata("PC 구매 가이드 | 블루딜", "완본체와 직접 조립의 총비용, 예산별 구성, SSD와 메인보드의 확인사항을 공식 자료와 함께 살펴보세요.", "/guides");

export default function GuidesPage() {
  return <div className="space-y-6"><header className="bd-surface p-5 sm:p-8"><p className="text-sm text-cyan-200">구매 판단을 돕는 공식 자료와 비교 기준</p><h1 className="mt-3 text-3xl font-semibold">PC 구매 가이드</h1><p className="mt-4 max-w-3xl text-base leading-7 text-white/80">모델명이나 표시 가격만으로 판단하기 어려운 부분을 정리했습니다. 용도와 예산, 호환성, 배송과 보증 조건을 함께 확인하세요.</p></header><GuideCards /></div>;
}
