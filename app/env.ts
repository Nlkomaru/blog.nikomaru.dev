import { defineEnv, string } from "void/env";

// Worker secrets. Values and validation live in env/.env.schema (varlock, #secret);
// this file exists because `void secret` and the dev server only accept declared keys.
// `.optional()`: void 1.13.1's dev server fails on required server keys
// ("Worker var X conflicts with a Cloudflare binding of the same name").
export default defineEnv({
	HAGAKI_GITHUB_TOKEN: string().optional(),
	AUTH_SECRET: string().optional(),
	GITHUB_CLIENT_ID: string().optional(),
	GITHUB_CLIENT_SECRET: string().optional(),
	OPENROUTER_API_KEY: string().optional(),
});
