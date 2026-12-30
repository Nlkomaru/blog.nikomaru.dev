import { defineHandler } from "void";
import { readAuthorRequest } from "../../../lib/author-request";
import { deletePost } from "../../../lib/post-editor-server";
import { validatePostUuid } from "../../../lib/post-validation";

/** 記事を画像ごと削除する。 */
export const POST = defineHandler(async (c) => {
	const { session, payload } = await readAuthorRequest(c);
	return { commitSha: await deletePost(session, validatePostUuid(payload)) };
});
