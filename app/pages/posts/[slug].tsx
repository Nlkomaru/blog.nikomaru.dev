import { Link, useShared } from "@void/react";
import { useState } from "react";
import { routeUrl } from "void/routes";
import { Citation } from "~/components/citation";
import { phrases } from "~/components/phrases";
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
					className="moving-title post-title phrased w-fit text-[1.45rem] leading-[1.45] sm:text-[1.6rem]"
					style={{ viewTransitionName: `title-${post.uuid}` }}
				>
					{phrases(post.title || post.slug)}
				</h1>
				<div className="mt-3 flex items-center gap-4 text-sm text-sub">
					{post.draft && <span className="draft-badge">下書き</span>}
					{post.created && <time className="tabular-nums">{formatDate(post.created)}</time>}
					{session?.isAuthor && (
						<>
							<Link
								href={routeUrl("/posts/[slug]/edit", {
									params: { slug: post.slug },
									query: post.draft ? { uuid: post.uuid } : undefined,
								})}
								className="nav-link"
							>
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
				draft={post.draft}
				className="article"
			/>
			<ReferenceList references={post.references} />
			<RelatedPosts graph={post.related} cdnBaseUrl={post.cdnBaseUrl} />
			{!post.draft && <Citation bibtex={toBibtex(post)} />}
		</article>
	);
}
