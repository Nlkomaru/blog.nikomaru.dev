import { defineHandler, type InferProps } from "void";
import { requireAuthorPage } from "../../lib/auth";
import { getEditorPost } from "../../lib/post-editor-server";

// MDXEditor is client-only; the loader still runs and its props are embedded in the shell.
export const ssr = false;

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
	requireAuthorPage(c);
	return getEditorPost({ slug: "" });
});
