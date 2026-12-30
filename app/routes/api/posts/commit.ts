import { defineHandler } from "void";
import { readAuthorRequest } from "../../../lib/author-request";
import { type CommitPostInput, commitPost } from "../../../lib/post-editor-server";

export const POST = defineHandler(async (c) => {
	const { session, payload } = await readAuthorRequest(c);
	const result = await commitPost(session, payload as CommitPostInput);
	return { commitSha: result.commitSha };
});
