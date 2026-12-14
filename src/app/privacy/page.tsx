import Link from "next/link";
import { pageMetadata } from "../../lib/site";

export const metadata = pageMetadata("개인정보처리방침 | BLUEDEAL", "블루딜의 계정 및 문의 정보 처리 안내", "/privacy");

export default function PrivacyPage() {
  return <article className="bd-surface-md mx-auto max-w-3xl space-y-6 p-5 text-sm leading-7 text-white/85 sm:p-8">
    <header>
      <h1 className="text-2xl font-semibold text-white">개인정보처리방침</h1>
      <p className="mt-2">블루딜은 회원 인증, 게시판 운영과 문의 처리를 위해 필요한 정보를 처리합니다.</p>
    </header>
    <section>
      <h2 className="font-semibold text-white">회원가입과 글쓰기</h2>
      <p>Google 로그인으로 계정을 확인합니다. Google의 계정 식별값을 블루딜 내부 식별값으로 변환하고, 사용자가 입력한 닉네임과 연결합니다. 닉네임 중복을 막기 위해 비교용 표기를 계정과 함께 관리합니다. 게시글 작성 시 닉네임이 공개됩니다. Google 이메일과 비밀번호는 블루딜 회원 정보로 저장하지 않습니다. 블루딜 로그인 쿠키는 최대 7일간 유효합니다.</p>
    </section>
    <section>
      <h2 className="font-semibold text-white">탈퇴와 제재 기록</h2>
      <p>내 계정에서 탈퇴하면 회원 정보와 작성자 연결을 삭제하고 로그인 세션을 무효화합니다. 탈퇴 전에 게시한 글과 글에 표시된 닉네임은 게시판에 남습니다. 기존 로그인 세션을 무효화하는 기록은 최대 7일 뒤 파기합니다. 진행 중인 글쓰기 제재의 재가입 우회를 막는 내부 식별값과 제재 종료일은 제재 기간 동안 보관한 뒤 파기합니다.</p>
    </section>
    {process.env.BLUEDEAL_WORKERS_TARGET ? <section>
      <h2 className="font-semibold text-white">사이트 운영</h2>
      <p>블루딜은 웹페이지 전송과 보안을 위해 Cloudflare를 이용합니다. 웹 요청을 처리하는 과정에서 IP 주소와 요청 정보가 처리될 수 있습니다.</p>
      <p className="mt-2"><a href="https://www.cloudflare.com/privacypolicy/" className="text-cyan-200 underline underline-offset-4">Cloudflare 개인정보 처리 안내</a></p>
    </section> : <section>
      <h2 className="font-semibold text-white">사이트 방문 통계</h2>
      <p>블루딜은 사이트 개선을 위해 Vercel Web Analytics로 공개 페이지의 방문 수, 조회 수, 유입 경로와 기기 종류 등 집계 통계를 확인합니다. 이 웹 분석은 쿠키를 사용하지 않습니다. 관심 상품, 계정, 로그인, 관리, 문의 및 글쓰기 화면은 집계에서 제외하고 방문 페이지 주소에서 검색어나 기타 주소 매개변수는 제거합니다.</p>
      <p className="mt-2"><a href="https://vercel.com/docs/analytics/privacy-policy" className="text-cyan-200 underline underline-offset-4">Vercel 웹 분석의 데이터 처리 안내</a></p>
    </section>}
    <section>
      <h2 className="font-semibold text-white">관심 상품 저장</h2>
      <p>관심 상품의 공개 상품 번호를 현재 브라우저의 로컬 저장소에 최대 30개 보관합니다. 계정과 연결하지 않으며 기기 간에 동기화하지 않습니다. 저장 목록을 열면 상품 설명을 표시하기 위해 해당 공개 상품 번호를 블루딜 서버에 요청합니다. 상품별 해제 버튼이나 브라우저 데이터 삭제로 목록을 지울 수 있습니다.</p>
    </section>
    <section>
      <h2 className="font-semibold text-white">문의와 개인정보 관련 요청</h2>
      <p>문의에 적은 내용과 이메일은 내용 확인과 회신에 사용합니다. 개인정보가 포함된 문의는 비공개로 접수해 주세요.</p>
      <p className="mt-2">개인정보 보호 업무와 고충 처리는 블루딜 운영팀이 담당합니다. 열람·정정·삭제·처리정지를 요청하거나 개인정보 관련 문의를 남기려면 <Link href="/contact/write?vis=private" prefetch={false} className="text-cyan-200 underline underline-offset-4">운영팀 비공개 문의</Link>를 이용해 주세요.</p>
    </section>
  </article>;
}
