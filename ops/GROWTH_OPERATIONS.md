# 블루딜 구매 정보와 검색 유입 운영

2026년 12월 2일 보강 기준입니다. 홈 검색과 예산 비교, 구매 가이드, 관심 상품 저장, 서버에서 제공하는 공개 게시판 첫 목록을 연결했습니다.

## 데이터 갱신

전체 가격의 정기 확인은 [가격 정기 갱신 계획과 운영](PRICE_REFRESH.md)을 따른다. `npm run prices:plan`으로 전체 대기열, `npm run prices:collect`로 지원 판매처의 실제 관측 후보를 만든다. 기존 30개 수동 확인 도구는 유지하되 정기 실행에서는 전체 대기열을 사용한다. 현재 판매처 피드와 블루딜 자체 API 변동 감시는 서로 다른 작업이다.

가격 확인 시각 `checkedAt`은 실제 판매처 확인 결과에만 부여합니다. 파일 생성·빌드·배포는 새 가격 확인이 아닙니다. `npm run data:normalize`와 빌드 전 정리는 기록을 합치고 시각·확인된 공통 사양을 맞출 뿐 판매처를 방문하지 않습니다.

공식 출처로 검토한 상품은 `src/content/products/growth-reviewed.json`에 모델 ID, 근거와 사실을 등록합니다. 이 자료는 공통 카탈로그, 검색 필터, 평가와 장단점에 연결됩니다. 다른 옵션에 같은 사양을 임의로 적용하지 않습니다. 한 모델에 상충하는 자료가 있으면 근거와 검토 상태부터 정리합니다.

검증된 가격 관측 파일을 적용할 때는 다음 명령을 사용합니다. `state=confirmed`, 기존 상품명과 공식 판매주소, 수량 1·옵션·가격·배송비·재고 일치 조건을 검사합니다. 더 최신인 관측을 과거 관측으로 덮어쓰지 않습니다. 이번에 확인하지 않은 쿠폰·카드 조건은 새로 확인한 것처럼 유지하지 않고 제거합니다.

```powershell
python -m ops.catalog.refresh_growth_prices --dry-run
python -m ops.catalog.refresh_growth_prices --output ops/private/growth-price-observations.json
node --experimental-strip-types ops/catalog/normalize-public.mjs --observations ops/private/growth-price-observations.json
npm run test:growth
npm run report:growth
```

`src/content/price-history.json`에는 실제 시각이 있는 관측만 누적합니다. 동일 판매 상품·동일 확인 시각은 중복 추가하지 않습니다. 7일·30일 최저는 해당 기간의 서로 다른 날짜 관측이 각각 7개·30개 이상이고 현재 관측도 24시간 이내인 경우에 계산합니다. 기록 사이의 변동과 전체 시장 최저가를 보장하지 않습니다.

## 검색 계정에서 확인할 항목

검색 계정 소유 확인과 제출 상태는 코드 검사로 확정할 수 없습니다. [Google Search Console](https://search.google.com/search-console)과 [네이버 서치어드바이저](https://searchadvisor.naver.com/)에서 해당 도메인을 선택해 다음을 확인합니다.

1. `https://bluedeal.co.kr` 소유 확인과 대표 호스트.
2. `/sitemap.xml` 수신 여부와 마지막 읽은 시각.
3. 홈, `/prices/fullpc`, `/prices/ssd`, `/prices/ssd?page=2`, `/guides`와 가이드 4편, 대표 상품 상세의 실제 수집·색인 사유.
4. 검색 제외 페이지가 공개 글·상품 전체로 잘못 확장되지 않았는지 확인.
5. 검색 노출·클릭·검색어·기기별 결과를 같은 기간으로 비교.

사이트맵 개수, 검색 허용 태그와 실제 검색 색인을 다른 지표로 취급합니다. 등록·제출만으로 검색 유입 증가를 약속하지 않습니다.

## 주간 운영 기록

```powershell
npm run report:growth
node ops/tests/live-readonly.mjs --base https://bluedeal.co.kr --report ops/private/live-growth.json
```

주간 기록에는 가격 24시간 이내 비율과 7일 초과 건수, 사양 충돌, 가이드 발행·보강, 검색 노출·클릭, 상품 상세 조회, 판매처 이동 집계를 둡니다. Vercel의 전체·경로 집계는 반환된 실제 시간 구간을 함께 보관합니다. 방문자 지표를 실제 인원으로 단정하거나 점검 방문을 독자 유입으로 계산하지 않습니다.

현재 방문 분석과 기존 `/go/` 클릭 집계를 사용합니다. Vercel Custom Events는 Pro·Enterprise에서 제공되므로 이 작업에서 추가 유료 기능을 켜거나 요금제를 변경하지 않았습니다. 클릭은 구매·제휴 실적과 구분하고 제휴처 리포트로 귀속을 별도 확인합니다.

## 배포 전 확인

원본 작업 저장소의 사용자 변경을 보존하고 실제 운영 커밋을 기준으로 통합합니다. 린트, 타입, 관련 단위 검사, 빌드와 로컬 임시 KV 검사를 통과한 변경만 배포 대상으로 삼습니다. 새 기능은 홈 → 검색 → 상품 상세 → 관심 상품 → 가이드와 가격표를 브라우저에서 확인합니다.

외부 채널 게시와 운영 배포는 요청 범위를 확인한 뒤 수행합니다. 계정 보관함, 로컬 환경변수와 비공개 조사 자료는 업로드하지 않습니다.
