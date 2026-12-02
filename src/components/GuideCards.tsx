import Link from "next/link";
import { GUIDE_POSTS } from "../content/guides";

export default function GuideCards({ category }: { category?: string }) {
  const guides = category ? GUIDE_POSTS.filter(guide => guide.relatedCategories.includes(category)) : GUIDE_POSTS;
  return <div className="grid gap-4 sm:grid-cols-2">{guides.map(guide => <article key={guide.slug} className="bd-surface-md p-5">
    <p className="text-sm text-cyan-200">{guide.category}</p><h3 className="mt-2 text-lg font-semibold leading-7"><Link href={`/guides/${guide.slug}`} prefetch={false} className="block min-h-11 hover:text-cyan-100 hover:underline">{guide.title}</Link></h3>
    <p className="mt-3 text-sm leading-6 text-white/80">{guide.description}</p><p className="mt-3 text-sm text-white/65">자료 확인 {guide.checkedOn} KST</p>
  </article>)}</div>;
}
