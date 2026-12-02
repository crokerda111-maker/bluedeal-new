import type { Post } from "../lib/postTypes";
import { publicContentSummary } from "../lib/searchMetadata";
import { SITE_URL } from "../lib/site";
import JsonLd from "./JsonLd";

export default function PostStructuredData({ post, path }: { post: Post | null; path: string }) {
  if (!post || post.isPrivate || post.boardKey === "inquiry") return null;
  return <JsonLd data={{ "@context": "https://schema.org", "@type": "Article", headline: post.title,
    description: publicContentSummary(post.content, post.title), mainEntityOfPage: SITE_URL + path, inLanguage: "ko-KR",
    datePublished: post.createdAt, dateModified: post.updatedAt ?? post.createdAt,
    author: { "@type": "Person", name: post.authorName || "블루딜 사용자" }, publisher: { "@type": "Organization", name: "블루딜", url: SITE_URL } }} />;
}
