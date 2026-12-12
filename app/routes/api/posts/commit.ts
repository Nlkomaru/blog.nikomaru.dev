import { HTTPException } from "hono/http-exception";
import { defineHandler } from "void";
import { requireAuthor } from "../../../lib/auth";
import { type CommitPostInput, commitPost } from "../../../lib/post-editor-server";

export const POST = defineHandler(async (c) => {
	// API routes have no built-in CSRF check, unlike page actions.
	if (c.req.header("origin") !== new URL(c.req.url).origin) {
		throw new HTTPException(403, { message: "cross-origin request" });
	}
	if (!c.req.header("content-type")?.startsWith("application/json")) {
		throw new HTTPException(415, { message: "JSON only" });
	}
	const session = requireAuthor(c);
	const payload = await c.req.json().catch(() => null);
	if (payload === null) {
		throw new HTTPException(400, { message: "invalid JSON body" });
	}
	const result = await commitPost(session, payload as CommitPostInput);
	return { commitSha: result.commitSha };
});
