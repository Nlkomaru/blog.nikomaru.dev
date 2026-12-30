import { Link } from "@void/react";
import { routeUrl } from "void/routes";
import { formatDate } from "../lib/format-date";
import type { Props } from "./index.server";

export default function PostsPage({ drafts, posts }: Props) {
	if (drafts.length === 0 && posts.length === 0) {
		return <p className="text-sub">まだ記事がありません。</p>;
	}
	return (
		<ul className="flex flex-col gap-7">
			{drafts.map((draft) => (
				<li key={draft.uuid} className="grid gap-1 sm:grid-cols-[7rem_1fr] sm:items-start sm:gap-6">
					<div className="flex items-center sm:h-[1.55rem]">
						<span className="inline-flex items-center rounded-full bg-wash px-2.5 py-1 text-xs leading-none font-medium text-sub">
							下書き
						</span>
					</div>
					<div>
						<Link
							href={routeUrl("/posts/[slug]/edit", {
								params: { slug: draft.slug },
								query: { uuid: draft.uuid },
							})}
							className="title-link post-title text-[1.125rem] leading-snug"
						>
							{draft.title || draft.slug}
						</Link>
					</div>
				</li>
			))}
			{posts.map((post) => (
				<li key={post.slug} className="grid gap-1 sm:grid-cols-[7rem_1fr] sm:items-start sm:gap-6">
					<div className="flex items-center sm:h-[1.55rem]">
						<time className="text-sm leading-none text-sub tabular-nums">
							{post.created && formatDate(post.created)}
						</time>
					</div>
					<div>
						<Link
							href={routeUrl("/posts/[slug]", { params: { slug: post.slug } })}
							prefetch={["visible", "hover"]}
							className="title-link post-title text-[1.125rem] leading-snug"
						>
							<span
								className="moving-title block"
								style={{ viewTransitionName: `title-${post.uuid}` }}
							>
								{post.title || post.slug}
							</span>
						</Link>
					</div>
				</li>
			))}
		</ul>
	);
}
