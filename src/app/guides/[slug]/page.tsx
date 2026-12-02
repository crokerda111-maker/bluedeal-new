import Link from "next/link";
import { notFound } from "next/navigation";
import { GUIDE_POSTS, getGuide } from "../../../content/guides";
import { CATALOG_PRODUCTS } from "../../../lib/catalogData";
import { pageMetadata, SITE_URL } from "../../../lib/site";
import { productCategoryLabel } from "../../../lib/productCatalog";
import JsonLd from "../../../components/JsonLd";

export function generateStaticParams() { return GUIDE_POSTS.map(guide => ({ slug: guide.slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const guide = getGuide((await params).slug);
  return guide ? pageMetadata(`${guide.title} | 블루딜`, guide.description, `/guides/${guide.slug}`) : pageMetadata("가이드를 찾을 수 없습니다 | 블루딜", "다른 구매 가이드를 확인해 주세요.", undefined, true);
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const guide = getGuide((await params).slug);
  if (!guide) notFound();
  const products = CATALOG_PRODUCTS.filter(product => guide.relatedCategories.includes(product.category) &&
    product.facts && product.facts.length >= 3 && product.kind !== "product-family" && product.kind !== "listed-wattage-option").slice(0, 4);
  return <article className="mx-auto max-w-4xl space-y-7">
    <JsonLd data={{ "@context": "https://schema.org", "@type": "Article", headline: guide.title, description: guide.description,
      mainEntityOfPage: `${SITE_URL}/guides/${guide.slug}`, inLanguage: "ko-KR", dateModified: guide.checkedOn,
      author: { "@type": "Organization", name: "블루딜", url: `${SITE_URL}/about` }, publisher: { "@type": "Organization", name: "블루딜", url: SITE_URL } }} />
    <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "블루딜", item: SITE_URL }, { "@type": "ListItem", position: 2, name: "구매 가이드", item: `${SITE_URL}/guides` },
      { "@type": "ListItem", position: 3, name: guide.title, item: `${SITE_URL}/guides/${guide.slug}` },
    ] }} />
    <nav aria-label="문서 경로" className="text-sm text-cyan-200"><Link href="/guides" className="inline-flex min-h-11 items-center underline">구매 가이드 목록</Link></nav>
    <header className="bd-surface p-5 sm:p-8"><p className="text-sm text-cyan-200">{guide.category}</p><h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">{guide.title}</h1><p className="mt-5 text-base leading-8 text-white/85">{guide.description}</p><p className="mt-4 text-sm text-white/70">블루딜 편집 · 자료 확인 {guide.checkedOn} KST</p></header>
    <nav aria-label="가이드 목차" className="bd-surface-md p-5"><h2 className="font-semibold">이 글에서 확인할 내용</h2><ol className="mt-3 space-y-1 text-sm text-cyan-200">{guide.sections.map((section, index) => <li key={section.title}><a href={`#section-${index + 1}`} className="inline-flex min-h-11 items-center underline underline-offset-4">{section.title}</a></li>)}</ol></nav>
    {guide.sections.map((section, index) => <section key={section.title} id={`section-${index + 1}`} className="bd-surface-md scroll-mt-40 space-y-4 p-5 sm:p-7">
      <h2 className="text-xl font-semibold sm:text-2xl">{section.title}</h2>
      {section.paragraphs.map(paragraph => <p key={paragraph} className="text-base leading-8 text-white/85">{paragraph}</p>)}
      {section.bullets?.length ? <ul className="list-disc space-y-3 pl-5 text-base leading-7 text-white/85">{section.bullets.map(bullet => <li key={bullet}>{bullet}</li>)}</ul> : null}
      {section.table ? <div className="overflow-x-auto rounded-xl border border-white/15" tabIndex={0} role="region" aria-label={`${section.title} 비교표`}><table className="w-full min-w-[32rem] text-left text-sm leading-7"><thead className="bg-white/5"><tr>{section.table.headers.map(header => <th key={header} scope="col" className="p-3 font-semibold">{header}</th>)}</tr></thead><tbody>{section.table.rows.map((row, rowIndex) => <tr key={rowIndex} className="border-t border-white/10">{row.map((cell, column) => column === 0 ? <th scope="row" key={column} className="p-3 font-medium text-white">{cell}</th> : <td key={column} className="p-3 text-white/80">{cell}</td>)}</tr>)}</tbody></table></div> : null}
      {section.sourceIndexes?.length ? <ul className="flex flex-wrap gap-x-5 text-sm text-cyan-200">{section.sourceIndexes.map(sourceIndex => { const source = guide.sources[sourceIndex]; return source ? <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline">{source.label}<span className="sr-only"> (새 창)</span></a></li> : null; })}</ul> : null}
    </section>)}
    <section className="bd-surface-md space-y-4 p-5 sm:p-7"><h2 className="text-xl font-semibold">자주 묻는 질문</h2>{guide.faq.map(item => <details key={item.question} className="rounded-xl border border-white/15 p-4"><summary className="min-h-11 cursor-pointer font-medium leading-7">{item.question}</summary><p className="mt-3 text-base leading-8 text-white/85">{item.answer}</p></details>)}</section>
    <section className="bd-surface-md p-5 sm:p-7"><h2 className="text-xl font-semibold">조건에 맞는 상품과 도구</h2><div className="mt-4 flex flex-wrap gap-3">{guide.relatedLinks?.map(link => <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center rounded-xl border border-cyan-200/30 px-4 text-sm text-cyan-100">{link.label}</Link>)}{guide.relatedCategories.map(category => <Link key={category} href={`/prices/${category}`} className="inline-flex min-h-11 items-center rounded-xl border border-white/20 px-4 text-sm text-white/85">{productCategoryLabel(category as Parameters<typeof productCategoryLabel>[0])} 비교</Link>)}</div>
      {products.length ? <ul className="mt-4 space-y-2">{products.map(product => <li key={product.id}><Link href={`/products/${product.id}`} className="inline-flex min-h-11 items-center text-sm leading-6 text-cyan-200 underline">{product.name}</Link></li>)}</ul> : null}
    </section>
    <section className="bd-surface-md p-5 sm:p-7"><h2 className="text-xl font-semibold">출처와 확인일</h2><p className="mt-3 text-sm text-white/75">공식 자료 확인 {guide.checkedOn} KST. 판매 옵션과 현재 가격·재고·보증은 구매 시점에 확인하세요.</p><ul className="mt-3 space-y-2 text-sm">{guide.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center break-words text-cyan-200 underline">{source.label}<span className="sr-only"> (새 창)</span></a></li>)}</ul></section>
  </article>;
}
