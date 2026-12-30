import { defineHandler } from "void";
import { readAuthorRequest } from "../../../lib/author-request";
import { unpublishPost } from "../../../lib/post-editor-server";
import { validatePostUuid } from "../../../lib/post-validation";

/** 公開中の記事を下書きに戻す。 */
export const POST = defineHandler(async (c) => {
	const { session, payload } = await readAuthorRequest(c);
	return { commitSha: await unpublishPost(session, validatePostUuid(payload)) };
});
