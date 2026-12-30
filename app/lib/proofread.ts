/** 校正の提案 1 件。`before` は本文にそのまま 1 か所だけある。 */
export interface Suggestion {
	before: string;
	after: string;
	reason: string;
}

/** 1 回に校正できる本文の長さ（文字数）。 */
export const MAX_PROOFREAD_LENGTH = 30_000;

// 校正で変えてはいけないもの: コード、JSX、リンク先・画像の URL、ディレクティブの記号。
const PROTECTED =
	/```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`|<\/?[A-Za-z][^>]*>|\]\([^)]*\)|https?:\/\/[^\s)>]+|^:::.*$/gm;

function occursOnce(body: string, text: string): boolean {
	const at = body.indexOf(text);
	return text !== "" && at >= 0 && body.indexOf(text, at + 1) < 0;
}

/** `[start, end)` が、保護する範囲を途中で切っていないか。 */
function cutsProtected(body: string, start: number, end: number): boolean {
	return [...body.matchAll(PROTECTED)].some(({ index, 0: text }) => {
		const stop = index + text.length;
		const overlaps = index < end && start < stop;
		return overlaps && (start > index || end < stop);
	});
}

const protectedParts = (text: string) => (text.match(PROTECTED) ?? []).join("\n");

/** 本文にそのまま当てられて、コードやタグを変えない提案だけを、出てくる順に返す。 */
export function usableSuggestions(body: string, suggestions: Suggestion[]): Suggestion[] {
	let end = 0;
	return suggestions
		.filter(({ before, after }) => before !== after && occursOnce(body, before))
		.map((suggestion) => ({ suggestion, start: body.indexOf(suggestion.before) }))
		.sort((a, b) => a.start - b.start)
		.filter(({ suggestion: { before, after }, start }) => {
			const stop = start + before.length;
			// 重なる提案は、先に適用したほうが後のほうの対象を消してしまう。
			if (start < end || cutsProtected(body, start, stop)) return false;
			if (protectedParts(before) !== protectedParts(after)) return false;
			end = stop;
			return true;
		})
		.map(({ suggestion }) => suggestion);
}

/** 提案を本文に当てる。校正後の編集で対象が見つからなくなっていれば `null`。 */
export function applySuggestion(body: string, { before, after }: Suggestion): string | null {
	// 置換文字列の `$&` などを解釈させないため、関数で渡す。
	return occursOnce(body, before) ? body.replace(before, () => after) : null;
}

/** 提案を一覧に出すための差分。前後の同じ部分は、変更の近くだけを残す。 */
export function suggestionDiff({ before, after }: Suggestion) {
	const CONTEXT = 12;
	const a = [...before];
	const b = [...after];
	const shorter = Math.min(a.length, b.length);
	let start = 0;
	while (start < shorter && a[start] === b[start]) start++;
	let tail = 0;
	while (tail < shorter - start && a.at(-1 - tail) === b.at(-1 - tail)) tail++;
	const head = a.slice(0, start);
	const rest = a.slice(a.length - tail);
	return {
		head: (head.length > CONTEXT ? "…" : "") + head.slice(-CONTEXT).join(""),
		removed: a.slice(start, a.length - tail).join(""),
		added: b.slice(start, b.length - tail).join(""),
		tail: rest.slice(0, CONTEXT).join("") + (rest.length > CONTEXT ? "…" : ""),
	};
}
