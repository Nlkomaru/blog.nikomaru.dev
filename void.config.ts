import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { defineConfig } from "void/config";

// Public Worker vars come from env/.env.schema (#worker). Only non-sensitive items
// are loaded, so this works without `varlock run` (vp check, editors, CI build)
// and can never put a secret into plain-text vars.
const varlockCli = join(
	dirname(createRequire(import.meta.url).resolve("varlock")),
	"../bin/cli.js",
);
const publicVars: Record<string, string> = JSON.parse(
	execFileSync(
		process.execPath,
		[varlockCli, "load", "--format", "json", "--filter", "#worker,!@sensitive"],
		{ encoding: "utf8", env: { ...process.env, VARLOCK_TELEMETRY_DISABLED: "1" } },
	),
);

const font = (file: string) =>
	({
		rel: "stylesheet",
		href: `https://cdn.jsdelivr.net/npm/gen-interface-jp@0.8.1/cdn/${file}`,
	}) as const;

export default defineConfig({
	sourceDir: "app",
	// vite-plus has no `vite` bin; deploy's default build is `vite build`.
	inference: { build: "vp build" },
	routing: { typedRoutes: true },
	head: {
		title: "にこまるのぶろぐ",
		htmlAttrs: { lang: "ja" },
		meta: [
			{ charset: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
		],
		link: [
			{ rel: "icon", href: "/favicon.ico" },
			font("400.css"),
			font("700.css"),
			font("display-500.css"),
		],
	},
	worker: {
		compatibility_date: "2026-10-01",
		compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"],
		vars: publicVars,
	},
	// No account_id: Void reads CLOUDFLARE_ACCOUNT_ID — never hard-code it.
	cloudflare: {
		name: "blog-nikomaru-dev",
		workers_dev: true,
		preview_urls: true,
		routes: [{ pattern: "blog.nikomaru.dev", custom_domain: true }],
		observability: { enabled: true },
	},
});
