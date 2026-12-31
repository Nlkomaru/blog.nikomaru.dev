import { defineHandler, defineHead, type InferProps } from "void";
import type { PageParams } from "void/routes";
import { requireAuthorPage } from "../../../lib/auth";
import { getEditorPost } from "../../../lib/post-editor-server";

// MDXEditor is client-only; the loader still runs and its props are embedded in the shell.
export const ssr = false;

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
	requireAuthorPage(c);
	const { slug } = c.req.param() as PageParams<"/posts/[slug]/edit">;
	// The post page adds the uuid when the post may not be in the CDN manifest yet.
	return getEditorPost({ slug, knownUuid: c.req.query("uuid") });
});

export const head = defineHead(() => ({
	title: "記事を編集 - にこまるのぶろぐ",
	meta: [{ name: "robots", content: "noindex, nofollow" }],
}));
