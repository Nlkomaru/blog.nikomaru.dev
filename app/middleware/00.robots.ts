import { env } from "cloudflare:workers";
import { defineMiddleware } from "void";
import { isPublicIndexingEnabled } from "../lib/seo";

const NOINDEX_HEADER = "noindex, nofollow, noarchive";

/** Blocks search/AI crawlers when blog.nikomaru.dev runs in authoring-only mode. */
export default defineMiddleware(async (c, next) => {
	if (isPublicIndexingEnabled(env.BLOG_PUBLIC_INDEXING)) {
		return next();
	}
	c.header("X-Robots-Tag", NOINDEX_HEADER);
	await next();
	if (!c.res.headers.has("X-Robots-Tag")) {
		c.res = new Response(c.res.body, c.res);
		c.res.headers.set("X-Robots-Tag", NOINDEX_HEADER);
	}
});
