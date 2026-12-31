/** 行に収まらないときに改行してよい位置の目印。収まるときは何も起きない。 */
export const SOFT_BREAK = /<SoftBreak\s*\/>/;

const CODE_OR_BREAK = new RegExp(
	`(\`\`\`[\\s\\S]*?\`\`\`|~~~[\\s\\S]*?~~~|\`[^\`\\n]*\`)|${SOFT_BREAK.source}`,
	"g",
);

/** 本文から目印を取り除く。コードの中はそのまま残す。 */
export function removeSoftBreaks(body: string): string {
	return body.replace(CODE_OR_BREAK, (_match, code?: string) => code ?? "");
}
