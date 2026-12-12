import { defineHandler, type InferProps } from "void";
import { isAllowedAuthor } from "../lib/auth";
import { type DraftSummary, loadAuthorDrafts } from "../lib/drafts";
import { postDateSortKey, resolvePostDate } from "../lib/format-date";
import { getHagakiClient } from "../lib/hagaki";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
	const client = getHagakiClient();
	let cdnLoaded = true;
	const published = await client.posts
		.list({ sortBy: "created", order: "desc" })
		// Before the first content deploy the CDN has no manifest yet.
		.catch(() => {
			cdnLoaded = false;
			return [];
		});

	// 執筆者がログインしているときだけリポジトリ内の下書きを取得し、公開読者には GitHub API を叩かない。
	const drafts: DraftSummary[] = isAllowedAuthor(c.get("authSession")?.user)
		? await loadAuthorDrafts(client, new Set(published.map((p) => p.uuid)), cdnLoaded)
		: [];

	c.header(
		"Cache-Control",
		c.req.header("cookie") ? "private, no-store" : "public, max-age=60, stale-while-revalidate=300",
	);

	const posts = published
		.map((post) => ({
			title: post.title,
			slug: post.slug,
			created: resolvePostDate(post),
		}))
		.sort((a, b) => postDateSortKey(b.created).localeCompare(postDateSortKey(a.created)));

	return {
		drafts,
		posts,
	};
});
