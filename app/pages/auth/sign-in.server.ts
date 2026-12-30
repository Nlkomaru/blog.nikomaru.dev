import { HTTPException } from "hono/http-exception";
import { defineHandler, defineHead } from "void";
import type { Href } from "void/routes";
import { forwardCookies, getAuth } from "../../lib/auth";

export const loader = defineHandler(() => ({}));

export const head = defineHead(() => ({
	title: "サインイン - にこまるのぶろぐ",
	meta: [{ name: "robots", content: "noindex, nofollow" }],
}));

// Page actions reject cross-origin POSTs on their own.
export const actions = {
	signIn: defineHandler(async (c) => {
		const { headers, response } = await getAuth(c.req.raw).api.signInSocial({
			body: { provider: "github", callbackURL: "/" },
			headers: c.req.raw.headers,
			returnHeaders: true,
		});
		if (!response?.url) throw new HTTPException(502, { message: "GitHub sign-in returned no URL" });
		forwardCookies(c, headers);
		return c.redirect(response.url as Href, 303);
	}),
	signOut: defineHandler(async (c) => {
		const { headers } = await getAuth(c.req.raw).api.signOut({
			headers: c.req.raw.headers,
			returnHeaders: true,
		});
		forwardCookies(c, headers);
		// Redirect so the middleware recomputes the shared session.
		return c.redirect("/", 303);
	}),
};
