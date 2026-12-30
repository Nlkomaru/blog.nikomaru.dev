import { env } from "cloudflare:workers";
import { defineHandler } from "void";
import { buildRobotsTxt, isPublicIndexingEnabled } from "../lib/seo";

export const GET = defineHandler((c) => {
	return c.text(buildRobotsTxt(isPublicIndexingEnabled(env.BLOG_PUBLIC_INDEXING)), 200, {
		"Cache-Control": "public, max-age=3600",
	});
});
