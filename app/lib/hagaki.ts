import { env } from "cloudflare:workers";
import { createHagakiClient } from "@morinoparty/hagaki";

/** Server-side hagaki client, configured from env/.env.schema (Worker vars + secrets). */
export const getHagakiClient = () =>
	createHagakiClient({
		github: {
			owner: env.HAGAKI_GITHUB_OWNER,
			repo: env.HAGAKI_GITHUB_REPO,
			branch: env.HAGAKI_GITHUB_BRANCH,
			contentPath: env.HAGAKI_GITHUB_CONTENT_PATH,
			auth: env.HAGAKI_GITHUB_TOKEN,
		},
		content: { cdnBaseUrl: env.HAGAKI_CDN_BASE_URL },
	});
