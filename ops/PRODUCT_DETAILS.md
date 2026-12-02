# 상품 상세 보강 운영

2026-12-02 KST. 가격 수집과 상품 상세 조사는 별도 작업이다. 프로그램은 전체 카탈로그의 부족 항목·우선순위·보류를 관리하고, GPT 작업은 정확한 모델의 공식 근거를 읽고 내용을 작성한다. 이 프로그램만 실행하면 자동으로 사양이 채워지거나 운영에 게시되는 것은 아니다.

## 실행과 공통 기록

사용자 변경이 없는 최신 main의 격리 작업 트리에서 실행한다. 기존 09:15·13:15·17:15·21:15 KST 편집 예약에 함께 실행하며 별도 예약은 만들지 않는다. 오전 09:00 부품 가격 작업은 동일 사양 근거를 재사용한다.

```powershell
npm run details:plan
```

기본 기록 위치는 저장소 상위 `outputs/bluedeal-detail-operations`다. `queue.json`은 전체 상품과 항목별 부족 근거, `review-next.json`은 우선 검토할 최대 6개 상품, `runs/`는 실행 요약과 실제 해소된 항목, `reviews/`는 보류 근거, `state.json`은 항목별 재검토 시점을 보관한다. Git에 포함하지 않는다. `--state-dir`로 테스트 전용 위치를 지정할 수 있다. 동시에 실행되면 잠금으로 중단한다. 비정상 종료 후 잠금은 해당 프로세스가 종료됐는지 확인한 뒤에만 정리한다.

판매 가능한 가격/재고 기록과 검토한 완본체의 부품을 우선하며, 공식 사양·설명·옵션 정보가 사진·후기·실측 조사보다 우선한다. 완본체의 판매 구성/보증과 제조사 품번, 제품군과 개별 모델을 구분한다. 기존 사양으로 표시하는 장점·주의사항은 빈 설명으로 세지 않는다. 알려진 이슈가 없다는 이유로 이슈를 만들어 채우지 않는다. 후기·실측 자료 부족은 제품 불량이나 성능 미달을 뜻하지 않는다.

## 검증 및 반영

1. `review-next.json`의 `pendingGaps`를 읽는다. 가격 갱신처럼 시각만 바꾸거나 제품명에서 사양을 추정하지 않는다. 정확한 모델·용량·색상·리비전과 국내 판매 구성을 확인한다.
2. 사양은 제조사 공식 페이지/매뉴얼, 판매 구성·국내 보증은 해당 판매처/유통사, 실측은 동일 모델·조건의 독립 자료에서 확인한다. 이미 정책·인증으로 막힌 사이트는 다른 브라우저나 전송 방식으로 우회하지 않는다.
3. 사양 자료는 아래 JSON 형태로 비공개 작업 기록에 저장한다. `expectedName`은 queue의 전체 `name`과 정확하게 같아야 한다. 출처는 실제 읽은 공식 HTTPS 주소이며 날짜는 KST 확인일이다. `facts`는 검증한 사양만 넣는다. 과거 오버레이를 다시 검토할 때 기존 facts를 빠뜨리면 적용을 거절하므로 전체 항목을 재검토한다. 독립 성능 실측은 이 제조사 사양 파일에 넣지 않는다.

```json
{
  "products": [{
    "id": "actual-catalog-id",
    "expectedName": "카탈로그의 정확한 상품 이름",
    "checkedOn": "2026-12-02",
    "headline": "확인한 상품 설명",
    "advantage": "사양 근거와 적용 조건이 있는 장점",
    "caution": "실제 확인해야 할 구매 조건",
    "source": "https://manufacturer.example/specification",
    "facts": [{"key": "memorySlots", "value": "4", "label": "메모리 슬롯", "source": "https://manufacturer.example/specification"}]
  }]
}
```

```powershell
node --experimental-strip-types ops/catalog/apply-detail-review.mjs ../outputs/bluedeal-detail-operations/verified-review.json
npm run details:plan
npm run test:details
npm run test:growth
npm run lint
npm run build
```

`apply-detail-review`는 모든 항목을 먼저 검사하고 `growth-reviewed.json`만 변경한다. 다른 상품의 확인일과 가격·재고·이력은 바꾸지 않는다. 전체 카탈로그와 공개 상세 페이지는 같은 보강 자료를 사용한다. 현재 제조사 사양 추가 프로그램은 일반 사양 전용이며 이미지·후기·판매처 보증 자료는 각각 기존 콘텐츠 구조에 출처와 함께 편집하고 검증한다.

검증된 변경을 승인된 운영 절차로 반영한 후 `/api/version`, `/api/products/status`, 실제 상세 페이지의 사양·출처·가격 상태를 확인한다. 최신 운영 데이터로 다시 plan을 실행한다. 로컬 구현, 커밋, 배포, 정기 실행을 구분해 기록한다. 다른 예약이 main을 갱신했으면 최신 main을 병합하고 가격 기록을 보존한다.

## 확인할 수 없는 항목

완료로 표시하지 않고 읽은 근거와 사유를 남긴다. 상품 전체 대신 실제 조사한 `fields`만 보류한다. `fields`는 queue의 `gap.field` 문자열이며 품번·사양·사진 등 확인하지 않은 항목을 함께 보류하지 않는다.

```json
{
  "productId": "actual-catalog-id",
  "fingerprint": "queue.json의 해당 상품 fingerprint",
  "fields": ["criterion:실제로 조사한 기준명"],
  "checkedAt": "실제 확인 시각(시간대 포함)",
  "outcome": "not-disclosed",
  "reason": "어떤 공식 자료를 확인했고 무엇이 공개되지 않았는지",
  "sources": ["https://manufacturer.example/specification"]
}
```

```powershell
node --experimental-strip-types ops/catalog/detail-queue.mjs record-review --input ../outputs/bluedeal-detail-operations/hold.json
```

`not-disclosed`·`review-not-found`는 30일, `exact-option-needed`·`access-blocked`는 7일 후 재검토 대상이 된다. 재검토는 접근 제한 해제나 우회 승인이 아니다. 새로운 공식 자료나 허용된 경로가 없으면 사유를 유지한다. 날짜가 미래이거나 24시간을 넘은 기록, 다른 상품/이전 자료 fingerprint, 근거 없는 보류는 거절한다. 사양·모델이 바뀌면 기존 보류를 자동으로 무효화한다. 실제 데이터에서 부족 항목이 없어져야 해소 수에 포함한다.

## 초기 적용 결과

867개 전체 점검. 공식 자료 보강 대상은 메인보드 3종(GIGABYTE B650M K rev.1.0, B850M FORCE V2, MSI MAG X870E TOMAHAWK MAX WIFI), 메모리 2종(Apacer NOX BLACK 32GB, BIWIN DW100 RGB BLACK 48GB), KIOXIA EXCERIA with Heatsink 2TB다. 73개 사양을 등록했고 기존 기준상 부족 항목 16개가 해소됐다. 기존 10개 상품의 87개 사양은 보존한다. 판매 리비전·국내 보증, 고정 메모리 다이, 독립 발열 실측, 제조사가 밝히지 않은 DRAM은 임의로 확정하지 않았다.

‘확인 필요’ 표현이 남은 상품 105개 중 판매 옵션·보증·전체 부품표 관련은 95개다. 이미지·후기는 별도 조사 대상으로 남는다. 모든 상품의 모든 빈 항목이 해결됐다는 뜻이 아니다.
