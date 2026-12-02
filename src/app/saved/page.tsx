import { pageMetadata } from "../../lib/site";
import SavedProductsClient from "./SavedProductsClient";
export const metadata = pageMetadata("관심 상품 | 블루딜", "이 브라우저에 저장한 상품을 다시 확인하고 비교하세요.", undefined, true);
export default function SavedProductsPage() {
  return <div className="space-y-6"><header><h1 className="text-3xl font-semibold">관심 상품</h1><p className="mt-3 text-base leading-7 text-white/80">이 브라우저에 최대 30개를 저장합니다. 브라우저 데이터를 지우면 저장 목록도 삭제됩니다. 가격·재고는 상품 상세에서 확인하세요.</p></header><SavedProductsClient /></div>;
}
