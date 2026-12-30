import { toJstDateOnly } from "./format-date";

const SITE_URL = "https://blog.nikomaru.dev";
const AUTHOR = "Nikomaru";
const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");

/** LaTeX で特別な意味を持つ文字を、そのまま印字される形にする。 */
function escapeLatex(text: string): string {
	const commands: Record<string, string> = {
		"\\": "\\textbackslash{}",
		"~": "\\textasciitilde{}",
		"^": "\\textasciicircum{}",
	};
	return text.replace(/[\\~^{}%&#$_]/g, (char) => commands[char] ?? `\\${char}`);
}

interface CitedPost {
	slug: string;
	title: string;
	/** `YYYY-MM-DD` または ISO 8601。 */
	created: string | null;
}

/** 記事を引用するための BibTeX エントリ。 */
export function toBibtex({ slug, title, created }: CitedPost): string {
	const [year, month] = created ? toJstDateOnly(created).split("-") : [];
	const fields = [
		`author = {${AUTHOR}}`,
		`title = {${escapeLatex(title || slug)}}`,
		...(year ? [`year = {${year}}`, `month = ${MONTHS[Number(month) - 1]}`] : []),
		`url = {${SITE_URL}/posts/${slug}}`,
	];
	// 引用キーに使えない文字（パーセントエンコードの % など）は落とす。
	const key = `${AUTHOR.toLowerCase()}${year ?? ""}${slug.replace(/[^0-9A-Za-z-]/g, "")}`;
	return `@misc{${key},\n${fields.map((field) => `  ${field},\n`).join("")}}`;
}
