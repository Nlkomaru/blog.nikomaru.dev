import { defineMiddleware } from "void";
import { type AuthSession, getAuth, isAllowedAuthor } from "../lib/auth";

declare module "void" {
	interface CloudContextVariables {
		// Not `session`: void reserves that name for its own auth.
		authSession: AuthSession | null;
		shared: {
			session: {
				name: string;
				image: string | null;
				githubUsername: string | null;
				isAuthor: boolean;
			} | null;
		};
	}
}

/** Resolves the session once per request for guards (`c.get("authSession")`) and the header (`useShared()`). */
export default defineMiddleware(async (c, next) => {
	// Better Auth sets its own cookies there.
	if (c.req.path.startsWith("/api/auth/")) return next();
	// Cookie が無い匿名リクエストでは Better Auth 初期化・セッション検証をスキップする。
	if (!c.req.header("cookie")) {
		c.set("authSession", null);
		c.set("shared", { session: null });
		return next();
	}
	let session: AuthSession | null = null;
	let cookies: string[] = [];
	try {
		const result = await getAuth(c.req.raw).api.getSession({
			headers: c.req.raw.headers,
			returnHeaders: true,
		});
		session = result.response;
		cookies = result.headers.getSetCookie();
	} catch {
		// A broken auth setup (e.g. missing secret) must not take public pages down.
	}
	c.set("authSession", session);
	c.set("shared", {
		session: session?.user
			? {
					name: session.user.name,
					image: session.user.image ?? null,
					githubUsername: session.user.githubUsername ?? null,
					isAuthor: isAllowedAuthor(session.user),
				}
			: null,
	});
	await next();
	// Cookie-cache refresh. Appending after next() is the only way that reaches every response type.
	if (cookies.length > 0) {
		c.res = new Response(c.res.body, c.res);
		for (const cookie of cookies) c.res.headers.append("Set-Cookie", cookie);
	}
});
