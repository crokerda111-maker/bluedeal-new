import { GMARKET_BLACK_FRIDAY } from "./gmarketBlackFriday";
import { kstDay } from "./dailyPc";

const ALIEXPRESS_BLACK_FRIDAY_ANNOUNCEMENT = "https://www.prnewswire.com/kr/news-releases/uC54CuB9ACuC775uC2A4uD504uB808uC2A4u002Cu002DuAD11uAD70uC81Cu002DuC5F4uAE30u002DuC787uB294u002Du0027uBE14uB799uD504uB77CuC774uB370uC774u0027-302944740.html";

const KB_ALIEXPRESS_PAYMENT_CONDITIONS = "개인 신용·체크카드 기존 보유 고객 대상. 기업·BC카드, K-VENUE와 간편결제는 제외됩니다. USD로 직접 결제해야 하며 배송비·세금 등을 뺀 상품금액을 기준으로 합니다. 기간 중 알리 ID당 1회 적용되며 다른 프로모션 코드와 중복되지 않습니다. 예산 소진 시 일찍 종료될 수 있습니다.";

const ALIEXPRESS_BLACK_FRIDAY_PAYMENT_OFFERS = [
  {
    summary: "대상 롯데 Visa · 100달러 이상 결제 시 30달러 즉시할인",
    conditions: "공식 안내의 카드번호 앞 6자리에 해당하는 개인 신용카드로 해외배송 상품을 USD로 직접 결제해야 합니다. 알리 ID당 기간 내 1회 선착순. K-VENUE와 간편결제는 제외되며 다른 쿠폰·할인과 중복되지 않습니다.",
    sourceLabel: "롯데 Visa 공식 조건",
    sourceUrl: "https://www.lottecard.co.kr/app/LPBNFDA_V300.lc?bigTabGubun=2&evnBultSeq=11379&evnCtgSeq=9999",
  },
  {
    summary: "롯데 Mastercard · 100달러 이상 결제 시 15달러 즉시할인",
    conditions: "롯데 Mastercard 개인 신용카드로 해외배송 상품을 USD로 직접 결제해야 합니다. 알리 ID당 기간 내 1회 선착순. K-VENUE와 간편결제는 제외되며 다른 쿠폰·할인과 중복되지 않습니다.",
    sourceLabel: "롯데 Mastercard 공식 조건",
    sourceUrl: "https://www.lottecard.co.kr/app/LPBNFDA_V300.lc?bigTabGubun=2&evnBultSeq=11377&evnCtgSeq=9999",
  },
  {
    summary: "KB국민 Visa · 150달러 이상 결제 시 22달러 즉시할인",
    conditions: KB_ALIEXPRESS_PAYMENT_CONDITIONS,
    sourceLabel: "KB국민 Visa 공식 조건",
    sourceUrl: "https://card.kbcard.com/BON/DVIEW/HBBMCXCRVNEC0001?eventNum=1002171&mainCC=a",
  },
  {
    summary: "KB국민 UnionPay · 100달러 이상 결제 시 16달러 즉시할인",
    conditions: KB_ALIEXPRESS_PAYMENT_CONDITIONS,
    sourceLabel: "KB국민 UnionPay 공식 조건",
    sourceUrl: "https://card.kbcard.com/BON/DVIEW/HBBMCXCRVNEC0001?eventNum=1002433&mainCC=a",
  },
  {
    summary: "KB국민 Mastercard · 100달러 이상 결제 시 15달러 즉시할인",
    conditions: `${KB_ALIEXPRESS_PAYMENT_CONDITIONS} Maestro 카드도 제외됩니다.`,
    sourceLabel: "KB국민 Mastercard 공식 조건",
    sourceUrl: "https://mapps.kbcard.com/BON/DVIEW/HBBMCXCRVNEC0001?eventNum=1002354&mainCC=a",
  },
] as const;

const ALIEXPRESS_BLACK_FRIDAY_PAYMENT = {
  period: "11월 19일~12월 3일",
  checkedOn: "2026. 11. 28.",
  offers: ALIEXPRESS_BLACK_FRIDAY_PAYMENT_OFFERS,
};

export type ShoppingEvent = {
  id: string;
  store: string;
  title: string;
  description: string;
  officialUrl: string;
  startsOn: string;
  endsOn: string;
  startsAt?: string;
  endsAt?: string;
  path?: string;
  announceOn?: string;
  payment?: {
    period: string;
    checkedOn: string;
    offers: readonly { summary: string; conditions: string; sourceLabel: string; sourceUrl: string }[];
  };
};

export const SHOPPING_EVENTS: readonly ShoppingEvent[] = [
  {
    id: "gmarket-black-friday",
    store: "G마켓",
    title: GMARKET_BLACK_FRIDAY.title,
    description: "PC 부품·완본체·주변기기·식품 핫딜과 할인 조건을 확인하세요.",
    officialUrl: GMARKET_BLACK_FRIDAY.officialUrl,
    startsOn: "2026-11-26",
    endsOn: "2026-11-30",
    announceOn: "2026-11-25",
    path: GMARKET_BLACK_FRIDAY.path,
  },
  {
    id: "auction-black-friday",
    store: "옥션",
    title: "옥션 11월 블랙프라이데이",
    description: "디지털·가전과 해외직구 기획전. 상품별 중복쿠폰과 카드 조건은 행사관에서 확인하세요.",
    officialUrl: "https://m.auction.co.kr/n/showroom/160",
    startsOn: "2026-11-26",
    endsOn: "2026-11-30",
  },
  {
    id: "gmarket-december-first-sale",
    store: "G마켓",
    title: "G마켓 12월 월첫세일",
    description: "행사 대상 상품의 7% 중복쿠폰은 25만 원 이상 최대 3만 원, 5만 원 이상 최대 1만 원, 1원 이상 최대 2천 원 한도입니다. 일부 상품은 지정 카드로 2만 원 이상 결제 시 7% 할인(최대 1만 원, ID당 하루 한도)이 적용됩니다.",
    officialUrl: "https://m.gmarket.co.kr/n/showroom/170",
    startsOn: "2026-12-01",
    endsOn: "2026-12-04",
  },
  {
    id: "auction-december-first-sale",
    store: "옥션",
    title: "옥션 12월 월첫세일",
    description: "행사 대상 상품의 7% 중복쿠폰은 25만 원 이상 최대 3만 원, 5만 원 이상 최대 1만 원, 1원 이상 최대 2천 원 한도입니다. 일부 상품은 지정 카드로 2만 원 이상 결제 시 7% 할인(최대 1만 원, ID당 일일 한도)이 적용됩니다.",
    officialUrl: "https://m.auction.co.kr/n/showroom/171",
    startsOn: "2026-12-01",
    endsOn: "2026-12-04",
  },
  {
    id: "11st-december-monthly-sale-2026",
    store: "11번가",
    title: "11번가 12월 월간 십일절",
    description: "패션·뷰티 대상 장바구니 쿠폰은 7만 원 이상 구매 시 3천 원 할인으로, ID당 하루 2장 발급됩니다. 12월 8일 오전 11시 위닉스 온풍기 타임딜, 9일 오후 6시 LG전자 라이브가 예정돼 있습니다. 판매 조건은 행사 시작 후 확인하세요.",
    officialUrl: "https://www.11stcorp.com/pr/detail?contentId=1859",
    startsOn: "2026-12-01",
    endsOn: "2026-12-11",
  },
  {
    id: "11st-iphone-17-256-white-2026-12-06",
    store: "11번가",
    title: "11번가 아이폰 17 256GB 화이트 타임딜",
    description: "자급제 모델 MG6K4KH/A의 오후 11시 편성입니다. 가격과 할인율은 타임딜 시작 후 공식 화면에서 공개됩니다.",
    officialUrl: "https://m.11st.co.kr/display-view/deal/timeDeal",
    startsOn: "2026-12-06",
    endsOn: "2026-12-06",
    startsAt: "2026-12-06T23:00:00+09:00",
    announceOn: "2026-12-05",
  },
  {
    id: "11st-lego-power-brand-show-december-2026",
    store: "11번가",
    title: "11번가 레고 파워브랜드쇼",
    description: "레고 포켓몬·테크닉·마인크래프트 등 참여 시리즈를 모은 행사입니다. 할인과 사은품은 행사 대상 상품 및 판매 조건에 따라 달라집니다.",
    officialUrl: "https://www.11stcorp.com/pr/detail?contentId=1860",
    startsOn: "2026-12-02",
    endsOn: "2026-12-04",
  },
  {
    id: "11st-dunkin-december-2026",
    store: "11번가",
    title: "11번가 12월 던킨데이",
    description: "대상 메뉴 모바일 교환권 행사입니다. 교환권은 영수증 한 장당 한 매, 유효기간 93일입니다. 일부 매장과 해피오더·배달·픽업에서는 사용할 수 없으며 다른 행사·쿠폰과 중복되지 않습니다.",
    officialUrl: "https://www.dunkindonuts.co.kr/index.php/event/view?id=5475",
    startsOn: "2026-12-01",
    endsOn: "2026-12-03",
  },
  {
    id: "coupang-rlux-beauty-festa-december-2026",
    store: "쿠팡 알럭스",
    title: "쿠팡 알럭스 뷰티 페스타",
    description: "설화수·더후·에스티로더 등 35개 브랜드가 참여하는 연말 뷰티 행사입니다. 오전 7시에 와우회원 전용 행사 상품이 골드박스에 공개되며, 브랜드별 다운로드 쿠폰은 적용 상품을 확인하세요.",
    officialUrl: "https://news.coupang.com/archives/69124/",
    startsOn: "2026-11-30",
    endsOn: "2026-12-13",
  },
  {
    id: "asus-component-upgrade-npay-2026",
    store: "ASUS",
    title: "ASUS PC 부품 구매 인증 네이버페이 포인트",
    description: "지정 공식 판매처에서 10월 1일부터 구매한 국내 정품 중 대상 메인보드·그래픽카드는 2만 원, 케이스·파워·쿨러는 1만 원 포인트를 지급합니다. 영수증과 제품 시리얼 사진을 등록해야 하며 RTX 5090은 제외됩니다. 포인트는 구매 인증 후 지급되며 수량 소진 시 종료될 수 있습니다.",
    officialUrl: "https://www.asus.com/kr/events/infoM/activity_11411",
    startsOn: "2026-10-17",
    endsOn: "2026-12-31",
    startsAt: "2026-10-17T00:00:00+09:00",
    endsAt: "2027-01-01T00:00:00+09:00",
  },
  {
    id: "lge-year-end-final-sale-2026",
    store: "LG전자",
    title: "엘지닷 연말결산 파이널 세일",
    description: "TV·냉장고·세탁기 등 연말 가전 기획전입니다. 앱 전용 쿠폰은 적용 모델과 최소 결제 조건을 확인하세요. 구독 혜택과 다품목 카드 캐시백은 각각 적용 조건과 지급 시점이 다릅니다.",
    officialUrl: "https://www.lge.co.kr/benefits/exhibitions/detail-PE01056015",
    startsOn: "2026-12-01",
    endsOn: "2026-12-17",
  },
  {
    id: "himart-year-end-gift-appliances-2026",
    store: "롯데하이마트",
    title: "롯데하이마트 연말 선물가전 세일",
    description: "공식몰의 연말 선물가전 기획전입니다. 대상 상품 쿠폰은 L.POINT 통합회원 ID당 한 번 다운로드하고 사용할 수 있으며, 주문 시 쿠폰을 선택해야 합니다.",
    officialUrl: "https://www.e-himart.co.kr/app/displayPlan/listPlanDetail?spdpNo=13868",
    startsOn: "2026-12-01",
    endsOn: "2026-12-31",
  },
  {
    id: "lge-kitchen-live-2026-12-07",
    store: "LG전자",
    title: "LG전자 연말결산 주방가전 라이브",
    description: "오후 8시 방송 예정입니다. 냉장고·김치냉장고·인덕션·광파오븐·식기세척기 등 대상 모델과 앱 쿠폰 조건은 방송에서 확인하세요.",
    officialUrl: "https://www.lge.co.kr/livecommerce/20261207-kitchen",
    startsOn: "2026-12-07",
    endsOn: "2026-12-07",
    startsAt: "2026-12-07T20:00:00+09:00",
    announceOn: "2026-12-06",
  },
  {
    id: "lge-simmons-live-2026-12-08",
    store: "LG전자",
    title: "엘지닷 시몬스 라이브",
    description: "오후 8시 공식 편성입니다. 대상 침대·매트리스와 쿠폰·카드·사은품 적용 조건은 라이브에서 확인하세요.",
    officialUrl: "https://www.lge.co.kr/livecommerce",
    startsOn: "2026-12-08",
    endsOn: "2026-12-08",
    startsAt: "2026-12-08T20:00:00+09:00",
    announceOn: "2026-12-06",
  },
  {
    id: "11st-lg-live-2026-12-09",
    store: "11번가",
    title: "11번가 월간 십일절 LG전자 라이브",
    description: "12월 월간 십일절 공식 공지에 오후 6시 편성됐습니다. 대상 옵션과 방송 중 결제 조건은 판매 화면에서 확인하세요.",
    officialUrl: "https://www.11stcorp.com/pr/detail?contentId=1859",
    startsOn: "2026-12-09",
    endsOn: "2026-12-09",
    startsAt: "2026-12-09T18:00:00+09:00",
    announceOn: "2026-12-06",
  },
  {
    id: "11st-winix-heater-timedeal-2026-12-08",
    store: "11번가",
    title: "11번가 위닉스 멀티 온풍기 타임딜",
    description: "12월 월간 십일절 공식 공지에 오전 11시로 편성됐습니다. 판매 옵션과 배송비, 쿠폰 적용 조건은 타임딜이 시작되면 확인할 수 있습니다.",
    officialUrl: "https://www.11stcorp.com/pr/detail?contentId=1859",
    startsOn: "2026-12-08",
    endsOn: "2026-12-08",
    startsAt: "2026-12-08T11:00:00+09:00",
    announceOn: "2026-12-07",
  },
  {
    id: "11st-lg-kimchi-fridge-timedeal-2026-12-08",
    store: "11번가",
    title: "11번가 LG 디오스 오브제컬렉션 김치냉장고 타임딜",
    description: "스탠드형 김치냉장고가 오후 3시 타임딜에 편성됐습니다. 모델명과 설치비, 할인 조건은 시작 후 상품 상세에서 확인하세요.",
    officialUrl: "https://www.11stcorp.com/pr/detail?contentId=1859",
    startsOn: "2026-12-08",
    endsOn: "2026-12-08",
    startsAt: "2026-12-08T15:00:00+09:00",
    announceOn: "2026-12-07",
  },
  {
    id: "lge-hydrotower-live-2026-12-09",
    store: "LG전자",
    title: "LG전자 하이드로타워 Max 라이브",
    description: "오후 8시 공식 편성입니다. 구매 가능한 모델과 혜택 조건은 방송과 상품 상세에서 확인하세요.",
    officialUrl: "https://www.lge.co.kr/livecommerce",
    startsOn: "2026-12-09",
    endsOn: "2026-12-09",
    startsAt: "2026-12-09T20:00:00+09:00",
    announceOn: "2026-12-06",
  },
  {
    id: "oliveyoung-december-sale",
    store: "올리브영",
    title: "올리브영 12월 올영세일",
    description: "2026 올리브영 어워즈 수상 상품과 한정 기획세트를 만날 수 있습니다. 오늘의 특가와 할인 쿠폰은 상품과 결제수단에 따라 달라집니다.",
    officialUrl: "https://www.oliveyoung.co.kr/store/planshop/getPlanShopDetail.do?dispCatNo=500000100019BHU",
    startsOn: "2026-11-29",
    endsOn: "2026-12-05",
  },
  {
    id: "emart-goraeit-winter-2026",
    store: "이마트",
    title: "이마트 고래잇 페스타 윈터 어메이징 세일",
    description: "겨울 먹거리와 생활용품 행사입니다. 공식 공지에서 국내산 딸기 500g은 신세계포인트 적립 대상이며, 냉장 한우 등심 1·1+등급은 12월 4~6일 지정 카드로 결제할 때 할인을 안내합니다. 품목별 적용일과 점포 재고는 방문 전에 확인하세요.",
    officialUrl: "https://www.shinsegaegroupnewsroom.com/emart-hosts-final-goraeit-festa-of-2026/",
    startsOn: "2026-12-03",
    endsOn: "2026-12-06",
    announceOn: "2026-12-02",
  },
  {
    id: "emart-e-reward-launch-2026",
    store: "이마트",
    title: "이마트 앱 e리워드 출시 행사",
    description: "12월 17일까지 이마트 앱 신규 가입자는 룰렛에 참여해 오프라인 이마트에서 쓰는 e머니 1,000~15,000점을 받을 수 있습니다. 기존 이용자는 앱의 e리워드 소개 페이지에서 혜택 받기를 눌러 20점을 받을 수 있습니다.",
    officialUrl: "https://www.shinsegaegroupnewsroom.com/e-mart-launches-e-reward-loyalty-program/",
    startsOn: "2026-12-03",
    endsOn: "2026-12-17",
    announceOn: "2026-12-07",
  },
  {
    id: "11st-december-msi-time-deal",
    store: "11번가",
    title: "11번가 MSI PRO MP275 E14L 모니터 타임딜",
    description: "오후 3시 편성입니다. 공개 가격과 재고는 쇼킹 타임딜에서 확인하세요.",
    officialUrl: "https://m.11st.co.kr/display-view/deal/timeDeal",
    startsOn: "2026-12-01",
    endsOn: "2026-12-01",
    startsAt: "2026-12-01T15:00:00+09:00",
    announceOn: "2026-11-30",
  },
  {
    id: "gmarket-ottogi-all-in-2026-12-07",
    store: "G마켓",
    title: "G마켓 오뚜기 올인 원데이",
    description: "라면·간편식·즉석밥을 대상으로 오후 10시까지 시간대별 선착순 타임딜을 편성했습니다. 공식 공지의 일반 고객 15% 쿠폰은 1만 원 이상 구매 시 최대 2만 원 할인입니다. 오뚜기 첫 구매 쿠폰은 대상 고객에게 한 번 제공됩니다. 남은 수량은 판매 화면에서 확인하세요.",
    officialUrl: "https://www.shinsegaegroupnewsroom.com/gmarket-launches-all-in-promotion-for-ottogi-products/",
    startsOn: "2026-12-07",
    endsOn: "2026-12-07",
    startsAt: "2026-12-07T00:00:00+09:00",
  },
  {
    id: "shinsegae-mall-winter-wish-list-2026",
    store: "신세계몰",
    title: "신세계몰 윈터 위시리스트",
    description: "연말 선물용 뷰티·패션·생활용품 기획전입니다. 신세계백화점몰 행사 대상 상품을 1만 원 이상 구매할 때 사용하는 7% 쿠폰은 행사 화면에서 발급할 수 있습니다.",
    officialUrl: "https://www.shinsegaegroupnewsroom.com/shinsegae-mall-year-end-gift-promotion/",
    startsOn: "2026-12-07",
    endsOn: "2026-12-13",
  },
  {
    id: "shinsegae-mall-welcome-relay-2026",
    store: "신세계몰",
    title: "신세계몰 웰컴 릴레이",
    description: "12월 한 달 동안 매일 오전 10시 상품 1개를 한정 수량으로 선보입니다. 기존 SSG닷컴 회원은 별도 가입 없이 신세계몰 앱에서 행사에 참여할 수 있습니다.",
    officialUrl: "https://www.shinsegaegroupnewsroom.com/shinsegae-mall-celebrates-launch-as-independent-company/",
    startsOn: "2026-12-01",
    endsOn: "2026-12-31",
    announceOn: "2026-12-02",
  },
  {
    id: "steam-winter-sale-2026",
    store: "스팀",
    title: "스팀 2026 겨울 할인",
    description: "PC 게임을 대상으로 하는 스팀 겨울 할인입니다. 행사 기간에 스팀 어워드 투표도 진행됩니다. 게임별 가격과 할인율은 행사 시작 후 상점에서 확인하세요.",
    officialUrl: "https://partner.steamgames.com/doc/marketing/upcoming_events/2026_winter_sale",
    startsOn: "2026-12-18",
    endsOn: "2027-01-05",
    startsAt: "2026-12-18T03:00:00+09:00",
    endsAt: "2027-01-05T03:00:00+09:00",
  },
  {
    id: "gmarket-december-perflab-live",
    store: "G마켓",
    title: "G마켓 G라이브 AMD × 퍼플랩 조립PC",
    description: "오후 8시 편성입니다. 완본체 구성, 방송 특가와 구매 조건은 방송에서 확인하세요.",
    officialUrl: "https://m.gmarket.co.kr/n/live",
    startsOn: "2026-12-01",
    endsOn: "2026-12-01",
    startsAt: "2026-12-01T20:00:00+09:00",
    announceOn: "2026-11-30",
  },
  {
    id: "coupang-digital-black-friday",
    store: "쿠팡",
    title: "쿠팡 가전·디지털 블랙프라이데이",
    description: "가전·디지털 기획전. 라이브 방송과 추가 할인은 일정과 상품에 따라 달라집니다.",
    officialUrl: "https://news.coupang.com/archives/68557/",
    startsOn: "2026-11-16",
    endsOn: "2026-11-29",
  },
  {
    id: "coupang-rocket-black-friday",
    store: "쿠팡 직구",
    title: "쿠팡 로켓직구 블랙프라이데이",
    description: "해외직구 가전·주변기기·식품 등. 배송비와 구매 조건은 상품별로 확인하세요.",
    officialUrl: "https://news.coupang.com/archives/68921/",
    startsOn: "2026-11-23",
    endsOn: "2026-12-01",
  },
  {
    id: "ssg-weekly-flyer",
    store: "SSG",
    title: "SSG 이번 주 전단행사",
    description: "신선식품, 간편식과 생활용품 행사. 할인 대상과 배송 조건은 상품별로 확인하세요.",
    officialUrl: "https://www.ssg.com/plan/planShop.ssg?dispCmptId=6000125592",
    startsOn: "2026-11-26",
    endsOn: "2026-12-02",
  },
  {
    id: "ssg-cj-festa",
    store: "SSG CJ",
    title: "SSG CJ 브랜드 FESTA",
    description: "대상 상품 3만 원 이상 구매 시 7천 원 장바구니 쿠폰이 적용됩니다. 행사 기간 중 ID당 한 번에 4매를 내려받을 수 있습니다.",
    officialUrl: "https://event.ssg.com/eventDetail.ssg?nevntId=1000000024730&domainSiteNo=6005",
    startsOn: "2026-11-19",
    endsOn: "2026-12-02",
  },
  {
    id: "ohou-kitchen-black-friday",
    store: "오늘의집",
    title: "오늘의집 집요한세일 블랙프라이데이 주방편",
    description: "조리도구·주방 수납 기획전. 선착순 쿠폰은 소진될 수 있습니다.",
    officialUrl: "https://events.ohou.se/promotion-pages/100525",
    startsOn: "2026-11-16",
    endsOn: "2026-11-30",
  },
  {
    id: "aliexpress-black-friday-bestsellers",
    store: "알리",
    title: "알리익스프레스 블랙프라이데이 베스트셀러",
    description: "연말 인기 상품 기획전. 쿠폰과 결제 할인은 상품 및 결제수단별 적용 조건을 확인하세요.",
    officialUrl: ALIEXPRESS_BLACK_FRIDAY_ANNOUNCEMENT,
    payment: ALIEXPRESS_BLACK_FRIDAY_PAYMENT,
    startsOn: "2026-11-27",
    endsOn: "2026-11-30",
  },
  {
    id: "aliexpress-choice-december",
    store: "알리",
    title: "알리익스프레스 12월 초이스데이",
    description: "블랙프라이데이의 마지막 해외직구 특가전입니다. 할인 적용 여부는 선택한 상품의 결제 화면에서 확인하세요.",
    officialUrl: ALIEXPRESS_BLACK_FRIDAY_ANNOUNCEMENT,
    payment: ALIEXPRESS_BLACK_FRIDAY_PAYMENT,
    startsOn: "2026-12-01",
    endsOn: "2026-12-03",
    announceOn: "2026-11-19",
  },
  {
    id: "11st-black-friday",
    store: "11번가",
    title: "11번가 해외직구·명품 블랙프라이데이",
    description: "해외직구·명품 기획전. 발급이 끝난 명품 쿠폰과 결제수단별 할인 가능 여부를 행사관에서 구분해 확인하세요.",
    officialUrl: "https://plan.11st.co.kr/plan/front/exhibitions/2243991/detail",
    startsOn: "2026-11-24",
    endsOn: "2026-11-30",
  },
  {
    id: "11st-grand-november",
    store: "11번가",
    title: "11번가 11월 그랜드십일절",
    description: "타임딜과 장바구니 쿠폰을 운영한 11월 행사입니다.",
    officialUrl: "https://plan.11st.co.kr/plan/mobile/exhibitions/2242545/detail",
    startsOn: "2026-11-01",
    endsOn: "2026-11-11",
  },
];

export function shoppingEventStatus(event: ShoppingEvent, now: number) {
  const today = kstDay(now);
  if (today > event.endsOn || (event.endsAt && now >= Date.parse(event.endsAt))) return "종료";
  if (today < event.startsOn || (event.startsAt && now < Date.parse(event.startsAt))) return "예정";
  if (event.startsAt && !event.endsAt && event.startsOn === event.endsOn) return "편성 시각 경과";
  return "진행";
}

const eventTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
});

export function shoppingEventDates({ startsOn, endsOn, startsAt, endsAt }: ShoppingEvent) {
  const dateLabel = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일`;
  const start = startsAt ? `${dateLabel(startsOn)} ${eventTime.format(new Date(startsAt))}` : dateLabel(startsOn);
  const cutoff = endsAt ? new Date(endsAt) : undefined;
  const endDate = cutoff ? kstDay(cutoff.getTime()) : endsOn;
  if (startsOn === endDate) return cutoff ? `${start}~${eventTime.format(cutoff)}` : start;
  const end = startsOn.slice(0, 7) === endDate.slice(0, 7) ? `${Number(endDate.slice(8))}일` : dateLabel(endDate);
  return cutoff ? `${start}~${end} ${eventTime.format(cutoff)}` : `${start}~${end}`;
}
