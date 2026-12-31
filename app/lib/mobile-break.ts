/** 狭い画面でだけ改行する目印。広い画面では何も表示しない。 */
export const MOBILE_BREAK = /<MobileBreak\s*\/>/;

const CODE_OR_BREAK = new RegExp(
	`(\`\`\`[\\s\\S]*?\`\`\`|~~~[\\s\\S]*?~~~|\`[^\`\\n]*\`)|${MOBILE_BREAK.source}`,
	"g",
);

/** 本文から目印を取り除く。コードの中はそのまま残す。 */
export function removeMobileBreaks(body: string): string {
	return body.replace(CODE_OR_BREAK, (_match, code?: string) => code ?? "");
}
