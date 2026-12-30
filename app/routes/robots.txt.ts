import { defineHandler } from "void";

const ROBOTS_TXT = `User-agent: *
Allow: /
Disallow: /auth/
Disallow: /posts/new
Disallow: /api/

Sitemap: https://blog.nikomaru.dev/sitemap.xml
`;

export const GET = defineHandler((c) => {
	return c.text(ROBOTS_TXT, 200, {
		"Cache-Control": "public, max-age=3600",
	});
});
