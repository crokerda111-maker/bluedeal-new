import { pageMetadata } from "../../lib/site";
import BoardTabs from "./BoardTabs";

export const metadata = pageMetadata("커뮤니티 | BLUEDEAL", "하드웨어 질문, 제품 사용기와 팁, 핫딜 정보를 블루딜 커뮤니티에서 나눠보세요.", "/community");

export default function CommunityLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-4">
      <BoardTabs />
      {children}
    </div>
  );
}
