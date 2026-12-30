import { Link } from "@void/react";
import { routeUrl } from "void/routes";
import type { RelatedPost } from "../lib/related-posts";

/** 関連記事。本文の横に余白がある画面では右下に固定し、それ以外では本文の後に置く。 */
export function RelatedPosts({ posts }: { posts: RelatedPost[] }) {
	if (posts.length === 0) return null;
	return (
		<aside aria-labelledby="related-posts" className="related-posts">
			<h2 id="related-posts" className="text-sm font-bold text-sub">
				関連記事
			</h2>
			<ul className="mt-3 space-y-3 text-sm leading-relaxed">
				{posts.map(({ slug, title }) => (
					<li key={slug}>
						<Link href={routeUrl("/posts/[slug]", { params: { slug } })} className="title-link">
							{title || slug}
						</Link>
					</li>
				))}
			</ul>
		</aside>
	);
}
