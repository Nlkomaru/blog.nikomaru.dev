import { Link } from "@void/react";
import { routeUrl } from "void/routes";
import { formatDate } from "../lib/format-date";
import type { Props } from "./index.server";

export default function PostsPage({ posts }: Props) {
	if (posts.length === 0) return <p className="text-sub">まだ記事がありません。</p>;
	return (
		<ul className="flex flex-col gap-12">
			{posts.map((post) => (
				<li key={post.slug} className="grid gap-1 sm:grid-cols-[7rem_1fr] sm:gap-6">
					<time className="text-sm text-sub tabular-nums sm:pt-1.5">
						{post.created && formatDate(post.created)}
					</time>
					<div>
						<Link
							href={routeUrl("/posts/[slug]", { params: { slug: post.slug } })}
							className="title-link post-title text-[1.35rem] leading-snug"
						>
							{post.title || post.slug}
						</Link>
						{post.description && <p className="mt-2 text-sub">{post.description}</p>}
					</div>
				</li>
			))}
		</ul>
	);
}
