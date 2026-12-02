export const placeholder = /확인 필요|확인 중|미확인|미공개|확인되지|추가 대조/;
const systems = new Set(['fullpc', 'halfpc', 'bundle']);
const official = source => /^manufacturer-(specifications|datasheet)$/.test(source.kind);
const independent = /실측|독립 벤치|간섭 검증|GPU 대역폭|레인 공유|다이 리비전 고정/;

// Coverage is a work queue, not a product rating. Unknown issues/reviews are never invented.
export function detailCoverage(product, context) {
  const gaps = [];
  const add = (kind, field, label) => gaps.push({ kind, field, label });
  const family = ['product-family', 'listed-wattage-option'].includes(product.kind);
  if (family) add('identity', 'exact-model', '제품군/출력 옵션의 개별 모델 확인');
  else if (!systems.has(product.category) && !product.manufacturerPartNumber) add('identity', 'part-number', '제조사 품번·리비전 대조');
  if (!product.description?.trim()) add('content', 'description', '상품 설명');
  if (!product.features.length) add('content', 'features', '제품 특징');
  if (!product.specifications.length) add('specification', 'specifications', '기본 사양');
  for (const spec of product.specifications.filter(spec => placeholder.test(spec.value))) {
    const kind = /판매 구성|보증|BOM|부품 목록|구성품/.test(spec.label + spec.value) ? 'seller-condition' : 'specification';
    add(kind, `spec:${spec.label}`, `${spec.label}: ${spec.value}`);
  }
  if (!systems.has(product.category) && !product.sources.some(official)) add('source', 'manufacturer-source', '공식 사양 출처');
  if (!context.hasBuyingNotes && !product.strengths.length) add('content', 'buying-notes', '근거가 있는 장점·구매 전 확인사항');
  if (!context.hasPhoto) add('image', 'photo', context.hasPhotoLinks ? '상세 화면용 이미지 (현재 공식 사진 링크 제공)' : '모델에 맞고 출처·사용 조건을 확인한 이미지');
  if (!product.reviewSummary || !product.reviewSources.length) add('review', 'review-summary', '동일 모델·옵션의 독립 리뷰/구매 후기');
  if (!family) for (const criterion of context.criteria ?? []) {
    if (criterion.met === null) add(independent.test(criterion.label) ? 'measurement' : 'specification', `criterion:${criterion.label}`, criterion.label);
  }
  return [...new Map(gaps.map(gap => [gap.field, gap])).values()];
}

export function reviewDisposition(row, receipts = [], now) {
  const holds = receipts.filter(receipt => receipt.fingerprint === row.fingerprint && Date.parse(receipt.nextReviewAt) > now);
  const fields = new Set(holds.flatMap(receipt => receipt.fields));
  const pendingGaps = row.gaps.filter(gap => !fields.has(gap.field));
  return { status: pendingGaps.length ? 'pending' : 'held', pendingGaps,
    nextReviewAt: holds.map(receipt => receipt.nextReviewAt).sort()[0] ?? null,
    holds: holds.map(({ fields, reason, outcome, nextReviewAt }) => ({ fields, reason, outcome, nextReviewAt })),
  };
}
