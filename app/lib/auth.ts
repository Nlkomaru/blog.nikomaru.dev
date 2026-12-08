import { env } from "cloudflare:workers";
import { betterAuth } from "better-auth";
import { HTTPException } from "hono/http-exception";
import type { CloudContext } from "void";

/**
 * Whether a GitHub login may write. Only the login counts: the display name
 * and email are set by the user and must never grant access.
 */
function isAllowedLogin(login: string | null | undefined): boolean {
	if (!login) return false;
	return env.ALLOWED_USERS.split(",").some((u) => u.trim().toLowerCase() === login.toLowerCase());
}

export function isAllowedAuthor(user: { githubUsername?: string | null } | null | undefined) {
	return isAllowedLogin(user?.githubUsername);
}

// baseURL(= リクエストの origin)ごとに BetterAuth インスタンスをメモ化する。
// 固定の redirect URL を持たないことで、production / preview バージョン /
// ローカル開発のどの origin でもそのまま動く。
const authCache = new Map<string, Auth>();

function buildAuth(baseURL: string) {
	// Better Auth would fall back to a public default secret (forgeable session cookies)
	// unless it detects production, which a Worker may not signal. Fail closed instead.
	if (!env.AUTH_SECRET) throw new Error("AUTH_SECRET is not set");
	return betterAuth({
		baseURL,
		secret: env.AUTH_SECRET,
		session: {
			cookieCache: {
				enabled: true,
				// DB-less 構成では session の実体がこの暗号化 Cookie に載る。
				maxAge: 60 * 60 * 24 * 7,
			},
		},
		socialProviders: {
			github: {
				clientId: env.GITHUB_CLIENT_ID,
				clientSecret: env.GITHUB_CLIENT_SECRET,
				mapProfileToUser: (profile) => ({
					name: profile.name || profile.login,
					email: profile.email,
					image: profile.avatar_url,
					githubUsername: profile.login,
				}),
			},
		},
		user: {
			additionalFields: {
				githubUsername: { type: "string", required: false, input: true },
			},
			validateUserInfo: async ({ source }) => {
				const login = (source as { oauth?: { profile?: { login?: string } } })?.oauth?.profile
					?.login;
				if (!isAllowedLogin(login)) {
					return {
						error: "forbidden",
						errorDescription: "このブログは許可されたユーザーのみ執筆・ログインできます。",
					};
				}
			},
		},
	});
}

type Auth = ReturnType<typeof buildAuth>;
export type AuthSession = Auth["$Infer"]["Session"];

/** リクエストの origin を baseURL としたメモ化済み BetterAuth インスタンス。 */
export function getAuth(request: Request): Auth {
	const origin = new URL(request.url).origin;
	let auth = authCache.get(origin);
	if (!auth) {
		auth = buildAuth(origin);
		authCache.set(origin, auth);
	}
	return auth;
}

/** Better Auth の Set-Cookie をレスポンスへ写す（Hono 経由の action 用）。 */
export function forwardCookies(c: CloudContext, headers: Headers) {
	for (const cookie of headers.getSetCookie()) c.header("Set-Cookie", cookie, { append: true });
}

/**
 * 書き込み系の API / action は必ずハンドラ冒頭でこれを呼ぶこと。
 * 未認証は 401、執筆権限のないユーザーは 403。
 * HTTPException の 4xx は本番でもメッセージが残る。
 */
export function requireAuthor(c: CloudContext): AuthSession {
	const session = c.get("authSession");
	if (!session?.user) throw new HTTPException(401, { message: "unauthorized" });
	if (!isAllowedAuthor(session.user)) throw new HTTPException(403, { message: "forbidden" });
	return session;
}

/** エディタ系ページの loader 冒頭で呼ぶ。執筆者以外はサインインページへ送る。 */
export function requireAuthorPage(c: CloudContext): void {
	if (!isAllowedAuthor(c.get("authSession")?.user)) {
		throw new HTTPException(302, { res: c.redirect("/auth/sign-in") });
	}
}
