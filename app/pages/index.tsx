import { Link } from "@void/react";
import { routeUrl } from "void/routes";
import { formatDate } from "../lib/format-date";
import type { Props } from "./index.server";

export default function PostsPage({ drafts, posts }: Props) {
	if (drafts.length === 0 && posts.length === 0) {
		return <p className="text-sub">まだ記事がありません。</p>;
	}
	return (
		<ul className="flex flex-col gap-12">
			{drafts.map((draft) => (
				<li key={draft.uuid} className="grid gap-1 sm:grid-cols-[7rem_1fr] sm:gap-6">
					<span className="inline-flex w-fit items-center rounded-full bg-wash px-2.5 py-0.5 text-xs font-medium text-sub sm:mt-1.5">
						下書き
					</span>
					<div>
						<Link
							href={routeUrl("/posts/[slug]/edit", {
								params: { slug: draft.slug },
								query: { uuid: draft.uuid },
							})}
							className="title-link post-title text-[1.35rem] leading-snug"
						>
							{draft.title || draft.slug}
						</Link>
						{draft.description && <p className="mt-2 text-sub">{draft.description}</p>}
					</div>
				</li>
			))}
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
