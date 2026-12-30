import type { PublicTypedEnvSchema, TypedEnvSchema } from "varlock/env";

// Types `env` from "cloudflare:workers": public #worker vars + the #secret keys.
type WorkerSecrets = Pick<
	TypedEnvSchema,
	| "HAGAKI_GITHUB_TOKEN"
	| "AUTH_SECRET"
	| "GITHUB_CLIENT_ID"
	| "GITHUB_CLIENT_SECRET"
	| "OPENROUTER_API_KEY"
>;

declare global {
	namespace Cloudflare {
		interface Env extends PublicTypedEnvSchema, WorkerSecrets {}
	}
}
