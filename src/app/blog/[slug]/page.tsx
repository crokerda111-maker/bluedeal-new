import { notFound, permanentRedirect } from "next/navigation";
import { getGuide } from "../../../content/guides";

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug === "pc-parts-price-checklist") permanentRedirect("/guides/prebuilt-vs-diy-total-cost");
  const guide = getGuide(slug);
  if (!guide) notFound();
  permanentRedirect(`/guides/${guide.slug}`);
}
