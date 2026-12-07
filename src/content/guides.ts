export type GuideSource = { label: string; url: string };

export type GuideSection = {
  title: string;
  paragraphs: string[];
  bullets?: string[];
  table?: { headers: string[]; rows: string[][] };
  sourceIndexes?: number[];
};

export type Guide = {
  slug: string;
  title: string;
  description: string;
  checkedOn: string;
  category: string;
  relatedCategories: string[];
  relatedLinks?: { label: string; href: string }[];
  sections: GuideSection[];
  faq: { question: string; answer: string }[];
  sources: GuideSource[];
};

export const GUIDE_POSTS: Guide[] = [
  {
    slug: "prebuilt-vs-diy-total-cost",
    title: "완본체와 직접 조립, 같은 구성의 총비용을 비교하는 방법",
    description: "CPU와 그래픽카드 이름만 맞추지 말고 메모리, SSD, 파워, Windows와 보증까지 같은 조건으로 비교하세요.",
    checkedOn: "2026-12-07",
    category: "PC 구매 가이드",
    relatedCategories: ["fullpc", "halfpc", "cpu", "gpu", "ram", "ssd", "psu"],
    relatedLinks: [
      { label: "완본체와 직접 조립 비용 계산기", href: "/evaluate" },
      { label: "완본체 구성과 가격 기록", href: "/prices/fullpc" },
    ],
    sections: [
      {
        title: "먼저 비교할 완성 구성을 정하세요",
        paragraphs: [
          "완본체와 개별 부품을 모아 조립하는 방식 중 어느 쪽이 항상 저렴하다고 정할 수는 없습니다. 실제 판매 조건을 같은 날 비교해야 합니다. Intel도 가격 외에 조립 시간, 운영체제와 지원 서비스를 함께 고려하도록 안내합니다.",
          "블루딜의 비교 기준은 구입 후 실제로 사용할 구성입니다. 같은 CPU와 GPU라도 램의 총용량과 개수, SSD의 정확한 모델, 메인보드의 확장성, 파워의 모델이 다르면 같은 구성으로 계산하지 않습니다. 완본체에서 꼭 바꾸려는 부품이 있다면 추가 지출을 먼저 적어 두세요.",
        ],
        bullets: [
          "CPU·GPU는 정확한 모델과 그래픽 메모리 용량을 맞춥니다.",
          "램은 총용량, 모듈 수, DDR 규격을 함께 기록합니다.",
          "SSD·메인보드·파워·쿨러·케이스는 브랜드만 적지 말고 모델명을 확인합니다.",
          "Windows 포함 여부와 보증 접수 주체를 별도 항목으로 둡니다.",
        ],
        sourceIndexes: [0],
      },
      {
        title: "표시가 대신 실제 추가 지출을 합산하세요",
        paragraphs: [
          "완본체 총비용은 배송 포함 결제가에 필요한 램·SSD·파워 보완비와 별도 OS·설치 비용을 더해 계산합니다. 직접 조립은 선택 부품의 배송 포함 금액에 조립을 맡기는 비용과 별도 소프트웨어 비용을 더합니다. 보유 부품을 재사용한다면 양쪽에서 실제 필요한 지출만 남깁니다.",
          "교체할 기본 부품을 중고로 팔 계획이 있어도 실제 매각 전에는 판매대금을 확정 절감액으로 빼지 않는 편이 안전합니다. 적립금, 후기 보상과 무이자 할부도 당장 지불할 결제액과 구분하세요. 조건부 쿠폰가는 계정과 결제수단에서 적용되는지 확인한 뒤 비교합니다.",
        ],
        table: {
          headers: ["비용 항목", "완본체", "직접 조립"],
          rows: [
            ["기본 하드웨어", "선택한 기본 옵션의 결제가", "목표 구성 부품별 결제가 합계"],
            ["배송", "본체 배송·지역 추가비", "판매처별 배송비·지역 추가비"],
            ["구성 보완", "필요한 추가·교체 부품과 작업비", "처음 선택한 부품에서 누락한 항목"],
            ["조립·설치", "포함 범위와 별도 비용 확인", "직접 작업 또는 위탁 견적"],
            ["Windows", "포함 에디션·라이선스 확인", "사용 가능한 라이선스 또는 별도 구매"],
          ],
        },
      },
      {
        title: "메모리를 추가할지, 두 장을 교체할지 비교하세요",
        paragraphs: [
          "램 슬롯이 남아 있어도 같은 속도로 확장할 수 있는지는 CPU와 메인보드에 따라 달라집니다. AMD가 표기한 Ryzen 7 9800X3D의 최대 메모리 속도는 램 두 장에서 DDR5-5600, 네 장에서 DDR5-3600입니다. 두 경우 모두 싱글랭크와 듀얼랭크에 같은 수치를 안내합니다.",
          "같은 CPU를 고른다면 기존 램을 유지하고 필요한 용량만 추가하는 비용과, 목표 용량을 두 장으로 맞추는 비용을 각각 계산하세요. 원하는 속도와 용량 조합을 메인보드의 메모리 지원 목록에서 확인하고, EXPO 설정은 제조사가 안내한 기본 지원 속도와 구분하세요.",
        ],
        sourceIndexes: [2, 3],
      },
      {
        title: "Windows 설치와 라이선스 포함을 구분하세요",
        paragraphs: [
          "판매 설명의 ‘Windows 설치’만으로 사용할 수 있는 라이선스까지 포함됐다고 판단하지 마세요. 포함 에디션, 라이선스 제공 방식, 구매 증빙을 판매자에게 확인합니다. Microsoft는 정품 인증 상태 확인 방법을 안내하면서, 인증 절차 자체가 정품 여부를 보증하지는 않는다고 설명합니다.",
          "기존 PC의 라이선스를 옮기려는 경우에도 이전 가능한 조건인지 먼저 확인해야 합니다. 확인 전에는 OS 비용을 0원으로 확정하지 말고 계산기의 별도 비용 항목으로 남겨 두세요.",
        ],
        sourceIndexes: [1],
      },
      {
        title: "비용 차이가 작다면 지원 방식과 작업 시간을 보세요",
        paragraphs: [
          "조립과 초기 불량 진단을 직접 하기 어렵고 문의 창구를 단순하게 두고 싶다면, 부품과 보증 범위가 명확한 완본체가 검토 대상입니다. 반대로 특정 보드의 확장 슬롯이나 파워·케이스를 지정하고 싶고 조립·점검을 맡거나 직접 할 수 있다면 개별 부품 구매가 맞을 수 있습니다.",
          "보증 기간의 숫자만 비교하지 말고 출장·택배 여부, 왕복 배송비, 부품 교체 시 보증 조건, 초기 불량의 접수 주체를 적습니다. 블루딜 비용 계산기에 양쪽 총액을 넣고, 계산에 포함하지 못한 조건이 무엇인지 함께 확인한 뒤 판단하세요.",
        ],
        bullets: [
          "완본체 검토 대상: 구성표가 명확하고 지원 편의에 가치를 두는 사람.",
          "직접 조립 검토 대상: 부품 선택권과 재사용이 중요하고 조립·진단을 처리할 수 있는 사람.",
          "구매 보류 대상: 기본 옵션, OS 또는 보증 범위가 불명확한 상품.",
        ],
        sourceIndexes: [0],
      },
    ],
    faq: [
      { question: "CPU와 그래픽카드만 같으면 같은 구성인가요?", answer: "아닙니다. 메모리 구성, SSD, 보드, 파워, 냉각, 운영체제와 보증 조건이 다를 수 있습니다. 꼭 필요한 조건을 맞춘 후의 총비용으로 비교하세요." },
      { question: "교체 부품의 중고 판매액을 빼도 되나요?", answer: "직접 입력한 예상 금액으로 별도 계산할 수는 있지만 확정 절감액은 아닙니다. 구매 결정 전에는 실제 지출 총액과 예상 회수액을 나눠 보세요." },
      { question: "Windows가 실행되면 라이선스도 포함된 건가요?", answer: "설치·실행 여부만으로 판단할 수 없습니다. 판매자가 제공하는 라이선스 방식과 구매 증빙을 확인하세요." },
    ],
    sources: [
      { label: "Intel 완본체·맞춤 조립·직접 조립 비교 안내", url: "https://www.intel.com/content/www/us/en/gaming/resources/how-to-choose-pre-built-vs-custom-pc.html" },
      { label: "Microsoft Windows 정품 인증 안내", url: "https://support.microsoft.com/en-us/windows/activation/activate-windows" },
      { label: "AMD Ryzen 7 9800X3D 공식 메모리 사양", url: "https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-7-9800X3D.html" },
      { label: "AMD Ryzen 오버클럭 메모리 호환 목록", url: "https://www.amd.com/en/products/processors/ryzen-compatible-memory.html" },
    ],
  },
  {
    slug: "pc-budget-200",
    title: "예산 200만원 PC, 구매 전에 확인할 구성과 비용",
    description: "본체만 200만원인지부터 정하고, 사용 목적·부품 모델·확장성·배송과 OS를 같은 기준으로 비교하는 체크리스트입니다.",
    checkedOn: "2026-12-02",
    category: "예산별 구매 가이드",
    relatedCategories: ["fullpc", "cpu", "gpu", "motherboard", "ram", "ssd", "psu"],
    relatedLinks: [
      { label: "완본체 예산과 구성 비교", href: "/prices/fullpc" },
      { label: "최종 구성 비용 계산", href: "/evaluate" },
    ],
    sections: [
      {
        title: "200만원에 포함할 범위부터 정하세요",
        paragraphs: [
          "예산은 본체의 상품가보다 실제 사용할 환경을 기준으로 정하는 것이 좋습니다. 모니터, Windows, 입력 장치까지 새로 필요하다면 본체에 200만원을 전부 쓸 수는 없습니다. 이미 가진 부품과 주변기기의 재사용 가능 여부를 먼저 적으세요.",
          "예를 들어 총예산 200만원에서 주변기기에 30만원, 설치·배송 등의 예비비에 10만원을 배정하기로 정했다면 본체에 쓸 한도는 160만원입니다. 이는 계산 방법을 설명하는 가정이며, 특정 제품의 현재 판매가나 적정 견적을 뜻하지 않습니다. 실제 필요한 품목의 확인 시점 가격으로 바꿔 계산하세요.",
        ],
        table: {
          headers: ["예산 범위", "먼저 확인할 것"],
          rows: [
            ["본체에만 200만원", "OS·배송·조립비가 본체 가격에 포함됐는지"],
            ["전체 환경에 200만원", "모니터·입력 장치·OS를 제외한 본체 한도"],
            ["기존 PC 업그레이드", "재사용 부품의 규격·상태와 추가 작업비"],
          ],
        },
      },
      {
        title: "게임과 작업 조건을 구체적으로 적으세요",
        paragraphs: [
          "‘게이밍’이라는 말만으로 필요한 구성을 정하기 어렵습니다. 주로 하는 게임, 모니터 해상도와 주사율, 사용하려는 그래픽 옵션을 적고 그 조건을 다룬 독립 실측을 찾으세요. 영상 편집이나 3D 작업은 사용하는 프로그램과 프로젝트의 권장 사양도 함께 봅니다.",
          "프레임 생성 사용 여부나 그래픽 옵션이 다른 결과를 그대로 비교하면 기대 성능을 잘못 판단할 수 있습니다. 특정 CPU·GPU를 예산만으로 단정 추천하기보다, 같은 조건의 결과를 놓고 우선순위를 정하는 것이 블루딜의 권장 방식입니다.",
        ],
        bullets: [
          "게임: 제목, 해상도, 목표 주사율과 그래픽 옵션을 기록합니다.",
          "작업: 프로그램 버전, 사용하는 기능과 메모리·VRAM 요구를 확인합니다.",
          "일상 사용: 저장 공간, 소음·크기, 무선 연결과 모니터 출력 조건을 정합니다.",
        ],
      },
      {
        title: "CPU와 GPU 외의 부품 모델도 확인하세요",
        paragraphs: [
          "Intel의 조립 안내는 CPU 선택과 다른 부품의 호환성, 케이스 크기를 함께 확인하도록 설명합니다. 완본체를 고를 때도 같은 원칙을 적용할 수 있습니다. 램은 총용량과 모듈 수, SSD는 용량과 정확한 모델, 보드는 필요한 M.2·USB·무선 기능을 확인하세요.",
          "파워는 출력 숫자와 인증 배지만으로 정하지 않습니다. 그래픽카드 제조사의 시스템 전력 권장치, 필요한 전원 커넥터, 파워의 정확한 모델을 대조합니다. NVIDIA도 카드 크기와 케이스 공간, 전원 케이블을 구매 전 확인하도록 안내합니다. 같은 GPU 이름을 사용하는 카드도 냉각기 크기와 전원 구성이 다를 수 있습니다.",
        ],
        table: {
          headers: ["항목", "판매자에게 확인할 질문"],
          rows: [
            ["램", "총용량과 모듈 수는 무엇이며 추가 장착이 가능한가요?"],
            ["SSD", "정확한 모델·용량과 방열판 포함 여부는 무엇인가요?"],
            ["보드", "필요한 M.2·확장 슬롯을 함께 사용할 수 있나요?"],
            ["파워·냉각", "정확한 모델과 GPU 전원·장착 조건을 충족하나요?"],
            ["출고 구성", "부품 대체 가능성이 있으면 주문 전에 모델을 확정할 수 있나요?"],
          ],
        },
        sourceIndexes: [0, 1],
      },
      {
        title: "최종 결제액과 사용 준비 상태를 확인하세요",
        paragraphs: [
          "카드 할인이나 회원 전용 쿠폰은 적용 대상, 한도와 최소 결제액이 있습니다. 적립과 구매 후 보상을 미리 차감하지 말고, 배송비를 포함해 실제 결제할 금액이 예산 이내인지 확인합니다. 주문서에 선택한 CPU·GPU·램·SSD 옵션을 남겨 두면 수령 후 구성 확인에도 도움이 됩니다.",
          "Windows를 사용할 계획이면 라이선스 포함 여부와 함께 공식 요구 사항을 확인하세요. Microsoft는 Windows 11에 호환 CPU, UEFI·보안 부팅 지원, TPM 2.0 등을 요구합니다. 최소 설치 요건이 원하는 게임이나 작업 성능을 보장하는 것은 아닙니다.",
          "이 가이드는 예산 안에서 빠뜨리는 비용을 줄이려는 사람에게 맞습니다. 지금 살 수 있는 특정 모델 순위가 필요한 경우에는 당일 옵션·재고·배송 조건을 확인한 별도의 상품 비교가 필요합니다.",
        ],
        sourceIndexes: [2],
      },
    ],
    faq: [
      { question: "200만원이면 QHD 게임을 모두 원활하게 할 수 있나요?", answer: "예산만으로 보장할 수 없습니다. 게임, 그래픽 옵션, 목표 프레임과 실제 구성에 따라 달라집니다. 같은 조건의 독립 실측을 확인하세요." },
      { question: "파워 출력이 높으면 다른 확인은 필요 없나요?", answer: "정확한 모델, GPU 제조사의 권장 시스템 전력, 전원 커넥터와 케이블, 케이스 장착 조건도 확인해야 합니다." },
      { question: "모든 예산을 본체에 써도 되나요?", answer: "모니터·OS·배송·조립 등 별도 지출이 없는지 먼저 확인하세요. 전체 사용 환경의 예산이라면 필요한 비용을 먼저 나눈 뒤 본체 한도를 정합니다." },
    ],
    sources: [
      { label: "Intel PC 부품 선택과 조립 안내", url: "https://www.intel.com/content/www/us/en/gaming/resources/how-to-build-a-gaming-pc.html" },
      { label: "NVIDIA 그래픽카드 크기·전원 확인 안내", url: "https://www.nvidia.com/en-us/geforce/news/ultimate-guide-to-5060/" },
      { label: "Microsoft Windows 11 하드웨어 요구 사항", url: "https://learn.microsoft.com/en-us/windows/whats-new/windows-11-requirements" },
    ],
  },
  {
    slug: "ssd-dram-hmb",
    title: "SSD의 DRAM과 HMB, 구매 전에 구분할 것",
    description: "HMB 지원을 전용 DRAM 탑재로 읽지 않도록 삼성 990 EVO Plus와 990 PRO의 공식 자료를 기준으로 구분합니다.",
    checkedOn: "2026-12-02",
    category: "SSD 구매 가이드",
    relatedCategories: ["ssd", "motherboard"],
    relatedLinks: [
      { label: "SSD 용량과 DRAM 조건으로 비교", href: "/prices/ssd" },
      { label: "990 EVO Plus 1TB 정보", href: "/products/curated-samsung-990-evo-plus-1tb" },
      { label: "990 PRO 2TB 정보", href: "/products/curated-samsung-990-pro-2tb" },
    ],
    sections: [
      {
        title: "HMB는 SSD 내부의 전용 DRAM과 다릅니다",
        paragraphs: [
          "SSD의 사양에서 DRAM과 HMB는 별도 항목으로 읽어야 합니다. 전용 DRAM은 SSD 자체에 탑재된 메모리이고, HMB는 SSD가 호스트 시스템의 메모리 일부를 활용하는 방식입니다. KIOXIA의 기술 설명도 DRAM을 생략한 SSD에서 호스트 메모리를 활용하는 HMB를 설명합니다.",
          "따라서 ‘HMB 지원’이라는 문구를 보고 ‘DRAM 탑재’로 분류하면 사양이 잘못 전달됩니다. 반대로 전용 DRAM이 없다는 사실만으로 모든 사용 환경의 체감이나 품질을 정할 수도 없습니다. 정확한 모델과 용량, 사용하는 장치와 작업에 맞는 근거를 따로 봐야 합니다.",
        ],
        sourceIndexes: [0],
      },
      {
        title: "990 EVO Plus와 990 PRO의 공식 표기는 다릅니다",
        paragraphs: [
          "삼성 990 EVO Plus 데이터시트의 캐시 항목은 HMB입니다. 990 PRO의 해당 데이터시트는 1TB에 LPDDR4 1GB, 2TB에 LPDDR4 2GB의 DRAM을 명시합니다. 아래 표는 이 자료가 명시한 모델·용량에 한정한 비교이며 다른 용량이나 제품으로 확대 적용하지 않습니다.",
          "같은 제품군도 품번, 용량, 방열판 구성과 수입·보증 조건을 나눠 확인하세요. ‘990’이나 ‘PRO’라는 검색어가 같아도 판매 상품이 동일하다는 뜻은 아닙니다. 제조사 자료의 모델 코드와 주문 옵션을 대조한 뒤 판매처별 가격을 비교합니다.",
        ],
        table: {
          headers: ["확인 대상", "캐시 공식 표기", "구매 시 함께 확인"],
          rows: [
            ["990 EVO Plus 1TB", "HMB", "MZ-V9S1T0BW 등 해당 시장의 모델 코드"],
            ["990 PRO 1TB", "LPDDR4 DRAM 1GB", "방열판·유통 형태·모델 코드"],
            ["990 PRO 2TB", "LPDDR4 DRAM 2GB", "MZ-V9P2T0BW 등 해당 시장의 모델 코드"],
          ],
        },
        sourceIndexes: [1, 2],
      },
      {
        title: "캐시 유무와 별도로 볼 성능과 보증 조건",
        paragraphs: [
          "운영체제와 게임을 넣을 SSD라면 필요한 용량, 장착할 M.2 규격과 지원 인터페이스를 먼저 맞추세요. 큰 파일을 자주 기록하는 작업용이라면 정확한 모델·용량의 지속 쓰기, 온도와 실제 작업 결과를 다룬 독립 실측도 확인하는 편이 좋습니다. 이 가이드가 두 제품의 실사용 성능을 직접 측정한 것은 아닙니다.",
          "제조사 최대 순차 속도는 정해진 시험 조건에서 나온 수치입니다. 삼성 자료도 시스템과 펌웨어, 설정 등에 따라 성능이 달라질 수 있다고 설명합니다. 숫자 하나만으로 파일 복사 시간이나 게임 로딩 차이를 계산하지 마세요. 제한 보증은 기간과 기록량 조건 중 먼저 도달하는 조건이 적용될 수 있으므로 해당 모델의 보증 설명을 함께 읽습니다.",
        ],
        bullets: [
          "같은 용량과 정확한 품번으로 성능 자료를 비교합니다.",
          "방열판 포함 여부와 노트북·메인보드의 장착 공간을 확인합니다.",
          "제조사 보증과 국내 판매자의 접수 조건을 구분합니다.",
          "현재 가격은 쿠폰·카드 조건과 배송비를 포함해 판매처에서 재확인합니다.",
        ],
        sourceIndexes: [1, 2],
      },
      {
        title: "정보가 부족할 때는 미확인으로 남기세요",
        paragraphs: [
          "제품명이 비슷하거나 판매 제목에 ‘DRAM’이 적혀 있다는 이유만으로 사양을 확정하지 않는 것이 좋습니다. 판매자에게 정확한 품번을 요청하고 제조사 데이터시트에서 같은 용량을 찾으세요. 공식 자료와 판매 설명이 충돌하면 어느 쪽을 확인해야 하는지 밝힌 상태로 판단을 보류합니다.",
          "블루딜의 SSD 필터에서 ‘미확인’은 전용 DRAM이 없다는 뜻이 아닙니다. 자료가 충분하지 않다는 상태입니다. 같은 모델에 연결된 판매가 기록이라면 하드웨어 사양은 공통으로 유지하고, 판매처별 차이는 배송·유통·보증과 가격 조건으로 구분해 읽으세요.",
        ],
      },
    ],
    faq: [
      { question: "HMB 지원이면 DRAM 있음으로 선택하면 되나요?", answer: "아닙니다. HMB는 호스트 메모리를 활용하는 방식이며 SSD 내부 전용 DRAM 탑재와 구분해야 합니다." },
      { question: "전용 DRAM이 있는 SSD가 무조건 더 좋은가요?", answer: "한 항목만으로 전체 품질이나 사용 성능을 확정할 수 없습니다. 정확한 모델·용량과 사용 목적, 지속 성능·온도·보증 조건을 함께 비교하세요." },
      { question: "DRAM 미확인은 DRAM이 없다는 뜻인가요?", answer: "자료로 탑재 여부를 확정하지 못했다는 뜻입니다. 제조사 품번과 같은 용량의 공식 자료를 추가로 확인해야 합니다." },
    ],
    sources: [
      { label: "KIOXIA HMB 기술 설명", url: "https://www.kioxia.com/en-jp/rd/technology/topics/topics-14.html" },
      { label: "Samsung 990 EVO Plus 공식 데이터시트 Rev.1.0", url: "https://download.semiconductor.samsung.com/resources/data-sheet/samsung_nvme_ssd_990_evo_plus_datasheet_rev.1.0.pdf" },
      { label: "Samsung 990 PRO 공식 데이터시트 Rev.1.0", url: "https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_NVMe_SSD_990_PRO_Datasheet_Rev.1.0_10129514049640.pdf" },
    ],
  },
  {
    slug: "b850m-m2-expansion",
    title: "B850M 메인보드, M.2와 확장 슬롯을 함께 확인하는 법",
    description: "M.2 슬롯 개수만 세지 말고 CPU별 대역폭과 PCIe 공유 조건까지 확인하세요. ASRock B850M Pro-A WiFi의 공식 자료를 예로 살펴봅니다.",
    checkedOn: "2026-12-02",
    category: "메인보드 구매 가이드",
    relatedCategories: ["motherboard", "ssd", "cpu", "gpu"],
    relatedLinks: [
      { label: "메인보드의 공식 사양과 확장성 비교", href: "/prices/motherboard" },
      { label: "장착할 SSD 조건 확인", href: "/prices/ssd" },
    ],
    sections: [
      {
        title: "칩셋 이름보다 정확한 모델의 매뉴얼을 보세요",
        paragraphs: [
          "B850M이라는 이름이나 M.2 슬롯 개수만으로 필요한 장치를 모두 함께 사용할 수 있다고 판단하면 안 됩니다. 같은 칩셋이어도 제조사가 슬롯과 연결을 배치한 방식이 다를 수 있습니다. 정확한 제품명과 리비전을 확인하고 공식 사양의 Storage·Slots 항목, 매뉴얼의 배치도와 대역폭 표를 함께 읽으세요.",
          "SSD를 몇 개 쓸지뿐 아니라 캡처 카드, 유선 랜 카드와 같은 확장 장치를 어디에 꽂을지 먼저 적습니다. 큰 그래픽카드의 냉각기가 아래 슬롯을 가릴 수 있는지도 실제 장착 치수와 보드 배치도로 확인해야 합니다.",
        ],
        bullets: [
          "모델명 뒤의 WiFi 등 접미사와 리비전을 정확히 맞춥니다.",
          "M.2 슬롯의 이름, 규격, 지원 인터페이스와 길이를 기록합니다.",
          "매뉴얼의 공유·비활성 조건과 장착할 CPU의 대역폭 표를 확인합니다.",
        ],
        sourceIndexes: [0, 1],
      },
      {
        title: "실제 사례에서는 슬롯 공유 조건이 중요합니다",
        paragraphs: [
          "ASRock B850M Pro-A WiFi의 공식 자료에는 M2_1·M2_2·M2_3 저장장치 슬롯이 나옵니다. M2_3에 장치를 장착하면 PCIE2가 비활성화된다고 명시돼 있습니다. SSD 한 개를 더 넣으면서 PCIE2의 확장 카드를 함께 쓸 계획이라면 이 조건을 먼저 해결해야 합니다.",
          "아래는 이 모델의 제조사 기본 사양을 요약한 것입니다. CPU에 따른 이용 가능 여부와 속도 차이는 공식 PCIe/M.2 대역폭 표를 우선합니다. 이 배치를 다른 B850M 보드에 그대로 적용하면 안 됩니다.",
        ],
        table: {
          headers: ["B850M Pro-A WiFi 슬롯", "제조사 기본 표기", "함께 읽을 조건"],
          rows: [
            ["M2_1", "CPU 연결, M.2 2280, PCIe 5.0 x4", "장착 CPU에 따른 세대·대역폭 차이, 우선 장착 슬롯 안내"],
            ["M2_2", "칩셋 연결, M.2 2280, PCIe 4.0 x4", "매뉴얼의 장착 안내와 방열판·공간 조건"],
            ["M2_3", "CPU 연결, M.2 2280, PCIe 4.0 x4", "사용 시 PCIE2 비활성, CPU별 대역폭 표 확인"],
          ],
        },
        sourceIndexes: [0, 1],
      },
      {
        title: "CPU와 SSD를 바꿀 때도 조건을 다시 확인하세요",
        paragraphs: [
          "이 보드의 공식 사양은 사용 CPU에 따라 PCIe와 M.2의 동작 모드가 달라질 수 있다고 안내합니다. 같은 AM5 소켓이라는 이유만으로 모든 CPU에서 동일한 확장 대역폭을 기대하지 마세요. 현재 CPU의 정확한 계열과 CPU 지원 목록, 필요한 BIOS 버전을 확인합니다.",
          "SSD에서는 M.2 2280 같은 외형과 NVMe·SATA 같은 인터페이스를 구분합니다. 슬롯 모양이 비슷하다고 모든 M.2 SSD를 지원하는 것은 아닙니다. 제조사가 명시한 지원 종류를 대조하고, SSD 방열판과 그래픽카드 사이의 공간, 고정 부품도 확인하세요. BIOS 업데이트가 필요하다면 해당 모델의 공식 절차와 주의사항을 따릅니다.",
        ],
        sourceIndexes: [0, 1],
      },
      {
        title: "장치 목록으로 구매 결정을 마무리하세요",
        paragraphs: [
          "SSD를 여러 개 쓰거나 확장 카드를 추가할 계획이 있다면 각 장치를 꽂을 슬롯을 표로 정리해 보는 것이 좋습니다. 현재 장치뿐 아니라 가까운 시일에 추가할 장치를 포함한 뒤, 동시에 사용할 수 없는 조합이 있는지 확인합니다. 사용하지 않을 고급 기능보다 필요한 장치가 실제로 함께 동작하는지가 우선입니다.",
          "이 확인법은 SSD 증설, 캡처 카드나 네트워크 카드 설치를 계획하는 사람에게 특히 유용합니다. 반대로 정확한 보드 모델과 CPU가 정해지지 않았다면 슬롯 수만으로 후보의 우열을 정하지 마세요. 블루딜의 메인보드 상세와 공식 자료를 함께 열고 최종 모델을 비교하세요.",
        ],
        bullets: [
          "장치별로 예정 슬롯과 사용 조건을 기록합니다.",
          "공유 조건으로 비활성화되는 다른 슬롯이 있는지 표시합니다.",
          "CPU 지원·BIOS와 그래픽카드의 물리적 간섭을 최종 대조합니다.",
          "자료에 없는 조합은 제조사·판매자에게 확인하고 호환을 확정하지 않습니다.",
        ],
      },
    ],
    faq: [
      { question: "M.2 슬롯이 3개면 SSD 3개와 모든 확장 카드를 함께 쓸 수 있나요?", answer: "보장되지 않습니다. 모델에 따라 공유 조건이 있습니다. 예로 B850M Pro-A WiFi는 M2_3 사용 시 PCIE2가 비활성화되므로 정확한 매뉴얼을 확인해야 합니다." },
      { question: "같은 AM5 CPU면 PCIe 속도도 같나요?", answer: "항상 같지는 않습니다. 해당 보드의 CPU별 PCIe/M.2 대역폭 표에서 정확한 CPU 계열에 적용되는 조건을 확인하세요." },
      { question: "M.2 SSD는 모양만 맞으면 장착해도 되나요?", answer: "길이와 키 형상 외에도 NVMe·SATA 지원, 슬롯 대역폭, 방열판과 주변 장치 공간을 대조해야 합니다." },
    ],
    sources: [
      { label: "ASRock B850M Pro-A WiFi 공식 사양과 슬롯 공유 조건", url: "https://www.asrock.com/MB/AMD/B850M%20Pro-A%20WiFi/index.asp" },
      { label: "ASRock B850M Pro-A WiFi 공식 사용자 매뉴얼", url: "https://download.asrock.com/Manual/B850M%20Pro-A%20WiFi.pdf" },
    ],
  },
];

export function getGuide(slug: string): Guide | undefined {
  return GUIDE_POSTS.find(guide => guide.slug === slug);
}
