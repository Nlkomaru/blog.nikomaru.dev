import { HTTPException } from "hono/http-exception";
import type { CloudContext } from "void";
import { requireAuthor } from "./auth";

/** 書き込み API の共通の入口。Origin・Content-Type・執筆権限を検査し、JSON 本文を返す。 */
export async function readAuthorRequest(c: CloudContext) {
	// API routes have no built-in CSRF check, unlike page actions.
	if (c.req.header("origin") !== new URL(c.req.url).origin) {
		throw new HTTPException(403, { message: "cross-origin request" });
	}
	if (!c.req.header("content-type")?.startsWith("application/json")) {
		throw new HTTPException(415, { message: "JSON only" });
	}
	const session = requireAuthor(c);
	const payload: unknown = await c.req.json().catch(() => null);
	if (payload === null) {
		throw new HTTPException(400, { message: "invalid JSON body" });
	}
	return { session, payload };
}
