import type { CatalogProduct, ProductSource } from "./productCatalog";
import componentReviews from "../content/products/component-reviews.json" with { type: "json" };

const componentReviewById = new Map(componentReviews.map(review => [review.id, review]));

export type ReviewedProduct = {
  id: string; headline: string; advantage: string; caution: string; source: string;
  manufacturerPartNumber?: string;
  checkedOn?: string;
  expectedName?: string;
  facts: { key: string; value: string; label?: string; source?: string }[];
};

export function enrichCatalogProducts(products: readonly CatalogProduct[], review: { checkedOn: string; products: ReviewedProduct[] }): CatalogProduct[] {
  const byId = new Map(review.products.map(product => [product.id, product]));
  return products.map(product => {
    const componentReview = componentReviewById.get(product.id);
    if (componentReview) {
      if (componentReview.expectedName !== product.name) throw new Error(`COMPONENT_REVIEW_NAME_MISMATCH: ${product.id}`);
      product = {
        ...product,
        reviewSummary: [product.reviewSummary, componentReview.summary].filter(Boolean).join(" "),
        reviewSources: [...new Map([...product.reviewSources, componentReview.source].map(source => [source.url, source])).values()],
        issues: [...product.issues, ...(componentReview.issues ?? [])],
        facts: [...(product.facts ?? []), ...Object.entries({
          psuNoiseTest: componentReview.noiseCriterionMet,
          caseThermals: componentReview.thermalCriterionMet,
          vrmThermalTest: componentReview.vrmCriterionMet,
        }).flatMap(([key, met]) => typeof met === "boolean" ? [{
          key,
          value: met ? "지원" : "미지원",
          source: componentReview.source,
        }] : []), ...(componentReview.includedFans ? [{
          key: "includedFans",
          value: componentReview.includedFans,
          source: componentReview.source,
        }] : [])],
      };
    }
    const entry = byId.get(product.id);
    if (!entry) return product;
    if (entry.expectedName && entry.expectedName !== product.name) throw new Error(`REVIEWED_PRODUCT_NAME_MISMATCH: ${product.id}`);
    const source = (url: string): ProductSource => ({
      label: `${product.brand} ${product.name} 공식 자료`, url,
      observedAt: `${entry.checkedOn ?? review.checkedOn}T00:00:00+09:00`, kind: "manufacturer-specifications",
    });
    const keys = new Set(entry.facts.map(fact => fact.key));
    const labels = new Set(entry.facts.map(fact => fact.label).filter(Boolean));
    const sources = [...product.sources, ...[...new Set([entry.source, ...entry.facts.map(fact => fact.source ?? entry.source)])].map(source)];
    return { ...product,
      description: entry.headline,
      manufacturerPartNumber: entry.manufacturerPartNumber ?? product.manufacturerPartNumber,
      notes: product.notes.map(note => entry.manufacturerPartNumber && note === "등록 사양의 정확한 제조사 품번·리비전은 추가 대조가 필요합니다."
        ? `공식 자료에서 확인한 품번은 ${entry.manufacturerPartNumber}입니다. 실제 출고 리비전·포장·국내 보증은 판매처에서 확인하세요.` : note),
      facts: [...(product.facts ?? []).filter(fact => !keys.has(fact.key)), ...entry.facts.map(fact => ({ key: fact.key, value: fact.value, source: source(fact.source ?? entry.source) }))],
      specifications: [...product.specifications.filter(spec => !labels.has(spec.label)), ...entry.facts.flatMap(fact => fact.label ? [{ label: fact.label, value: fact.value }] : [])],
      sources: [...new Map(sources.map(item => [item.url, item])).values()],
    };
  });
}
