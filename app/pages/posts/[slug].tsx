import { Link, useShared } from "@void/react";
import { useState } from "react";
import { routeUrl } from "void/routes";
import { Citation } from "~/components/citation";
import { PostActions } from "~/components/post-actions";
import { PostBody } from "~/components/post-body";
import { ReferenceList } from "~/components/reference-list";
import { RelatedPosts } from "~/components/related-posts";
import { toBibtex } from "../../lib/bibtex";
import { formatDate } from "../../lib/format-date";
import type { Props } from "./[slug].server";

export default function PostPage(post: Props) {
	const { session } = useShared();
	const [error, setError] = useState<string | null>(null);
	return (
		<article>
			<header className="mb-12">
				<h1
					className="moving-title post-title w-fit text-[1.45rem] leading-[1.45] sm:text-[1.6rem]"
					style={{ viewTransitionName: `title-${post.uuid}` }}
				>
					{post.title || post.slug}
				</h1>
				<div className="mt-2 flex min-h-8 items-center gap-2 text-sm text-sub">
					{post.draft && <span className="draft-badge">下書き</span>}
					{post.created && <time className="tabular-nums">{formatDate(post.created)}</time>}
					{session?.isAuthor && (
						<>
							<Link
								href={routeUrl("/posts/[slug]/edit", {
									params: { slug: post.slug },
									query: post.fromRepo ? { uuid: post.uuid } : undefined,
								})}
								className="meta-btn ml-2"
							>
								<svg
									aria-hidden="true"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									strokeWidth="2"
									strokeLinecap="round"
									strokeLinejoin="round"
									className="size-3.5 shrink-0"
								>
									<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
									<path d="m15 5 4 4" />
								</svg>
								編集
							</Link>
							<PostActions
								uuid={post.uuid}
								title={post.title || post.slug}
								canUnpublish={!post.draft}
								onError={setError}
							/>
						</>
					)}
				</div>
				{error && (
					<p role="alert" className="mt-3 text-sm text-taken">
						{error}
					</p>
				)}
			</header>
			<PostBody
				markdown={post.body}
				articleId={post.uuid}
				cdnBaseUrl={post.cdnBaseUrl}
				fromRepo={post.fromRepo}
				className="article"
			/>
			<ReferenceList references={post.references} />
			<RelatedPosts graph={post.related} cdnBaseUrl={post.cdnBaseUrl} />
			{!post.draft && <Citation bibtex={toBibtex(post)} />}
		</article>
	);
}
