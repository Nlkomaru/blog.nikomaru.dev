/** 記事の `reference/<id>.bib` 1 件。本文からは `<Cite id="<id>" />`、画像からは `<Image cite="<id>" />` で引用する。 */
export interface Reference {
	id: string;
	/** 貼り付けられた BibTeX エントリの原文。 */
	bibtex: string;
}

interface BibtexEntry extends Reference {
	type: string;
	/** 小文字のフィールド名 → LaTeX を含む値。 */
	fields: Record<string, string>;
}

/** 文献一覧の表示内容。 */
export interface ReferenceSummary {
	id: string;
	authors: string;
	title: string;
	/** 掲載誌・出版社など。 */
	venue: string;
	year: string;
	/** 動画の中の、引用した時間。 */
	time: string;
	url: string | null;
}

// ファイル名と HTML の id になる。先頭のドットは許さない。
const REFERENCE_ID = /^[\w-][\w.-]*$/;
const CITE = /<Cite\s+id="([\w.-]+)"\s*\/>/;
const IMAGE_CITE = /(<Image\b(?:"[^"]*"|[^">])*?)\scite="([\w.-]+)"/;
// コードの中に書かれたものは引用として扱わない。
const CODE_OR_CITE = new RegExp(
	`(\`\`\`[\\s\\S]*?\`\`\`|~~~[\\s\\S]*?~~~|\`[^\`\\n]*\`)|${CITE.source}|${IMAGE_CITE.source}`,
	"g",
);

export function isReferenceId(value: unknown): value is string {
	return typeof value === "string" && value.length <= 100 && REFERENCE_ID.test(value);
}

/** 本文で引用している文献の id を、最初に出てくる順に返す。添字 + 1 が文献番号になる。 */
export function citedIds(body: string): string[] {
	const ids = [...body.matchAll(CODE_OR_CITE)].flatMap((match) => match[2] ?? match[4] ?? []);
	return [...new Set(ids)];
}

/** 本文の `<Cite />` を置き換える。コードの中はそのまま残す。 */
export function replaceCites(body: string, replace: (id: string, cite: string) => string): string {
	return body.replace(CODE_OR_CITE, (match: string, code?: string, id?: string) =>
		code === undefined && id ? replace(id, match) : match,
	);
}

/** 本文と画像の引用を、別の文献に付け替える。`to` が `null` なら引用を消す。 */
export function changeCitedId(body: string, from: string, to: string | null): string {
	return body.replace(
		CODE_OR_CITE,
		(match: string, _code?: string, id?: string, image?: string, imageId?: string) => {
			if (id === from) return to === null ? "" : `<Cite id="${to}" />`;
			if (imageId === from) return to === null ? `${image}` : `${image} cite="${to}"`;
			return match;
		},
	);
}

/** `open` の位置にある `{` に対応する `}` の位置。閉じていなければ -1。 */
function closingBrace(text: string, open: number): number {
	let depth = 0;
	for (let i = open; i < text.length; i++) {
		if (text[i] === "\\") i++;
		else if (text[i] === "{") depth++;
		else if (text[i] === "}" && --depth === 0) return i;
	}
	return -1;
}

function parseFields(source: string): Record<string, string> {
	const fields: Record<string, string> = {};
	const name = /[\s,]*([\w-]+)\s*=\s*/y;
	const bare = /[^\s,#{}"]+/y;
	const concat = /\s*#\s*/y;
	let at = 0;
	const take = (pattern: RegExp) => {
		pattern.lastIndex = at;
		const match = pattern.exec(source);
		if (match) at = pattern.lastIndex;
		return match;
	};
	for (let field = take(name); field; field = take(name)) {
		let value = "";
		do {
			if (source[at] === "{") {
				const end = closingBrace(source, at);
				if (end < 0) return fields;
				value += source.slice(at + 1, end);
				at = end + 1;
			} else if (source[at] === '"') {
				let end = at + 1;
				while (end < source.length && source[end] !== '"') {
					end = source[end] === "{" ? Math.max(closingBrace(source, end), end) + 1 : end + 1;
				}
				value += source.slice(at + 1, end);
				at = end + 1;
			} else {
				value += take(bare)?.[0] ?? "";
			}
		} while (take(concat));
		fields[(field[1] ?? "").toLowerCase()] = value;
	}
	return fields;
}

/** BibTeX のエントリを取り出す。閉じていないものと @string などは無視する。 */
export function parseBibtex(text: string): BibtexEntry[] {
	const entries: BibtexEntry[] = [];
	const start = /@(\w+)\s*\{/g;
	for (let match = start.exec(text); match; match = start.exec(text)) {
		const open = start.lastIndex - 1;
		const end = closingBrace(text, open);
		if (end < 0) break;
		start.lastIndex = end + 1;
		const type = (match[1] ?? "").toLowerCase();
		if (["comment", "string", "preamble"].includes(type)) continue;
		const [, key = "", rest = ""] = /^([^,]*),?([\s\S]*)$/.exec(text.slice(open + 1, end)) ?? [];
		// `DBLP:conf/nips/...` のようなキーもファイル名にできる形へ揃える。
		const id = key
			.trim()
			.replace(/[^\w.-]+/g, "-")
			.replace(/^\.+/, "")
			.slice(0, 100);
		if (!isReferenceId(id)) continue;
		entries.push({
			id,
			type,
			fields: parseFields(rest),
			bibtex: text.slice(match.index, end + 1),
		});
	}
	return entries;
}

const ACCENTS: Record<string, string> = {
	"`": "\u0300",
	"'": "\u0301",
	"^": "\u0302",
	"~": "\u0303",
	"=": "\u0304",
	u: "\u0306",
	".": "\u0307",
	'"': "\u0308",
	r: "\u030a",
	H: "\u030b",
	v: "\u030c",
	c: "\u0327",
	k: "\u0328",
};
const LETTERS: Record<string, string> = {
	ss: "ß",
	o: "ø",
	O: "Ø",
	l: "ł",
	L: "Ł",
	ae: "æ",
	AE: "Æ",
	oe: "œ",
	OE: "Œ",
	aa: "å",
	AA: "Å",
	i: "i",
	textbackslash: "\\",
	textasciitilde: "\ue003",
	textasciicircum: "^",
};

/** 文献情報によく出る LaTeX の記法を普通の文字に直す。 */
function decodeLatex(text: string): string {
	return (
		text
			// 印字する波括弧と ~ は、最後に記法としての { } ~ を消すまで退避する。
			.replace(/\\\{/g, "\ue001")
			.replace(/\\\}/g, "\ue002")
			.replace(/\\([`'^"~=.])\s*\{?\\?([A-Za-z])\}?/g, (_, a: string, c: string) => c + ACCENTS[a])
			.replace(/\\([uvHckr])(?:\{\\?([A-Za-z])\}|\s+([A-Za-z]))/g, (_, a: string, b, c) => {
				return (b ?? c) + ACCENTS[a];
			})
			.replace(/\\([A-Za-z]+)\s*(?:\{\})?/g, (_, name: string) => LETTERS[name] ?? "")
			.replace(/\\([%&#$_])/g, "$1")
			.replace(/---/g, "—")
			.replace(/--/g, "–")
			.replace(/[{}]/g, "")
			.replace(/~/g, " ")
			.replace(/\ue001/g, "{")
			.replace(/\ue002/g, "}")
			.replace(/\ue003/g, "~")
			.replace(/\s+/g, " ")
			.trim()
			.normalize("NFC")
	);
}

function formatAuthors(source: string): string {
	// {World Health Organization} のように括られた and では区切らない。
	const names = source
		.split(/\s+and\s+(?![^{]*\})/i)
		.map((name) => decodeLatex(name).split(/,\s*/).reverse().join(" "))
		.filter(Boolean);
	const listed = names.filter((name) => name !== "others");
	if (listed.length < names.length || listed.length > 3) {
		return `${listed.slice(0, 3).join(", ")} et al.`;
	}
	return listed.join(", ");
}

/** `http(s)` の URL だけを通す。 */
function webUrl(value: string | undefined): string | null {
	const url = value?.replace(/\\url|[{}\\\s]/g, "");
	return url && /^https?:\/\//i.test(url) && URL.canParse(url) ? url : null;
}

/** `note` のうち、`10:47--15:33` のように時間だけが書かれたもの。 */
const TIME_NOTE = /^\d+(?::\d{2}){1,2}(?:–\d+(?::\d{2}){1,2})?$/;

/** 保存された `.bib` の内容を、一覧に出す形にする。読み取れなければ id を題名にする。 */
export function summarizeReference({ id, bibtex }: Reference): ReferenceSummary {
	const fields = parseBibtex(bibtex)[0]?.fields ?? {};
	const doi = fields.doi?.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").replace(/[{}\\\s]/g, "");
	const arxiv = /arxiv/i.test(fields.archiveprefix ?? fields.eprinttype ?? "")
		? fields.eprint?.trim()
		: undefined;
	const publication = [
		fields.journal,
		fields.journaltitle,
		fields.booktitle,
		webUrl(fields.howpublished) ? undefined : fields.howpublished,
		fields.publisher,
		fields.school,
		fields.institution,
		fields.organization,
	].find(Boolean);
	const note = decodeLatex(fields.note ?? "");
	return {
		id,
		authors: formatAuthors(fields.author ?? fields.editor ?? ""),
		title: decodeLatex(fields.title ?? "") || id,
		venue: decodeLatex(publication ?? ""),
		year: decodeLatex(fields.year ?? fields.date?.slice(0, 4) ?? ""),
		time: TIME_NOTE.test(note) ? note : "",
		url:
			webUrl(fields.url) ??
			webUrl(fields.howpublished) ??
			webUrl(doi && `https://doi.org/${doi}`) ??
			webUrl(arxiv && `https://arxiv.org/abs/${arxiv}`),
	};
}
