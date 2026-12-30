import tailwindcss from "@tailwindcss/vite";
import { voidReact } from "@void/react/plugin";
import { voidPlugin } from "void";
import { defineConfig } from "vite-plus";

const ignorePatterns = [
	"**/app/varlock-env.d.ts",
	"**/.void/**",
	"**/.void-wrangler.jsonc",
	"**/.cloudflare/**",
	"**/dist/**",
	"**/node_modules/**",
];

export default defineConfig({
	plugins: [voidPlugin(), voidReact({ viewTransitions: true }), tailwindcss()],
	// Matches the GitHub OAuth App's dev callback URL.
	server: {
		port: 3000,
	},
	// @jsquash/avif ships a worker that uses dynamic imports for
	// multi-threaded encoding; vite's worker bundler defaults to IIFE which
	// doesn't support code-splitting, so switch the worker output to ESM.
	worker: {
		format: "es",
	},
	resolve: {
		// `~/*` from tsconfig.json.
		tsconfigPaths: true,
	},
	// @jsquash/avif ships WASM that vite's dep optimizer can't relocate
	// (results in 404 for `avif_enc.wasm`). Skip pre-bundling so the lib
	// resolves the wasm relative to its own package URL.
	optimizeDeps: {
		exclude: ["@jsquash/avif"],
	},
	fmt: {
		useTabs: true,
		ignorePatterns,
	},
	lint: {
		ignorePatterns,
	},
	run: {
		tasks: {
			ci: {
				command: "vp build",
				dependsOn: ["check:ci", "test", "typecheck"],
				cache: false,
			},
		},
	},
});
