import { env } from "cloudflare:workers";
import { HTTPException } from "hono/http-exception";
import { defineHandler } from "void";
import { requireAuthor } from "../../../lib/auth";
import { getHagakiClient } from "../../../lib/hagaki";
import { imagePathsFor } from "../../../lib/image-paths";
import { isValidUuid } from "../../../lib/post-validation";

/**
 * 執筆者向けのコミット済み画像プロキシ。
 * 下書き記事や公開直後の画像は公開 CDN が 404 を返すため、GitHub リポジトリから直接取得する。
 */
export const GET = defineHandler(async (c) => {
	requireAuthor(c);
	const uuid = c.req.query("uuid");
	const id = c.req.query("id");
	if (!isValidUuid(uuid) || !isValidUuid(id)) {
		throw new HTTPException(400, { message: "invalid image query" });
	}
	const path = `${imagePathsFor(uuid, env.HAGAKI_GITHUB_CONTENT_PATH).repoDir}${id}.avif`;
	const bytes = await getHagakiClient().files.getBinary(path);
	if (!bytes) {
		throw new HTTPException(404, { message: "image not found" });
	}
	return new Response(new Uint8Array(bytes), {
		headers: {
			"Content-Type": "image/avif",
			"Cache-Control": "private, max-age=3600, immutable",
			"X-Content-Type-Options": "nosniff",
		},
	});
});
