const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

const jstDateFormatter = new Intl.DateTimeFormat("ja-JP", {
	timeZone: "Asia/Tokyo",
	year: "numeric",
	month: "numeric",
	day: "numeric",
});

const jstDateOnlyFormatter = new Intl.DateTimeFormat("en-CA", {
	timeZone: "Asia/Tokyo",
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
});

/**
 * 値が実在する `YYYY-MM-DD` 形式の日付文字列であるかを検証する。
 */
export function isDateOnly(value: unknown): value is string {
	if (typeof value !== "string") return false;
	const match = DATE_ONLY_REGEX.exec(value);
	if (!match) return false;
	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const check = new Date(Date.UTC(year, month - 1, day));
	return (
		check.getUTCFullYear() === year &&
		check.getUTCMonth() === month - 1 &&
		check.getUTCDate() === day
	);
}

/**
 * ISO 8601 日時文字列または `YYYY-MM-DD` 文字列を日本時間（Asia/Tokyo）の `YYYY/M/D` 形式に整形する。
 * `YYYY-MM-DD` はタイムゾーン変換せずそのまま暦日として扱う。
 */
export function formatDate(isoOrDate: string): string {
	if (!isoOrDate) return isoOrDate;
	if (isDateOnly(isoOrDate)) {
		const [y, m, d] = isoOrDate.split("-");
		return `${Number(y)}/${Number(m)}/${Number(d)}`;
	}
	const date = new Date(isoOrDate);
	if (Number.isNaN(date.getTime())) return isoOrDate;
	return jstDateFormatter.format(date);
}

/**
 * 記事の公開日時を解決する。frontmatter の `option.date` が指定されていれば優先し、
 * 無ければ hagaki が生成した `created` を返す。
 */
export function resolvePostDate(post: {
	created?: string | null;
	option?: Record<string, unknown>;
}): string | null {
	const override = post.option?.date;
	if (isDateOnly(override)) return override;
	return post.created ?? null;
}

/**
 * 記事日付（`YYYY-MM-DD` または ISO 8601）を比較可能な UTC ISO 文字列へ正規化する。
 */
export function postDateSortKey(isoOrDate: string | null): string {
	if (!isoOrDate) return "";
	if (isDateOnly(isoOrDate)) {
		return new Date(`${isoOrDate}T00:00:00+09:00`).toISOString();
	}
	const date = new Date(isoOrDate);
	return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

/**
 * Date または ISO 8601 文字列を日本時間（Asia/Tokyo）の `YYYY-MM-DD` 文字列へ変換する。
 */
export function toJstDateOnly(input: Date | string): string {
	if (typeof input === "string" && isDateOnly(input)) return input;
	const date = input instanceof Date ? input : new Date(input);
	return Number.isNaN(date.getTime())
		? jstDateOnlyFormatter.format(new Date())
		: jstDateOnlyFormatter.format(date);
}

/**
 * ISO 8601 日時文字列または `YYYY-MM-DD` 文字列から日本時間（Asia/Tokyo）の 4 桁の年を取り出す。
 */
export function extractPostYear(isoOrDate: string | null): string | null {
	if (!isoOrDate) return null;
	if (isDateOnly(isoOrDate)) return isoOrDate.slice(0, 4);
	const date = new Date(isoOrDate);
	if (Number.isNaN(date.getTime())) return null;
	return jstDateOnlyFormatter.format(date).slice(0, 4);
}

/**
 * ISO 8601 日時文字列または `YYYY-MM-DD` 文字列を日本時間（Asia/Tokyo）の `MM/DD` 形式に整形する。
 */
export function formatMonthDay(isoOrDate: string): string {
	if (!isoOrDate) return isoOrDate;
	if (isDateOnly(isoOrDate)) {
		const [, m, d] = isoOrDate.split("-");
		return `${m}/${d}`;
	}
	const date = new Date(isoOrDate);
	if (Number.isNaN(date.getTime())) return isoOrDate;
	const [, m, d] = jstDateOnlyFormatter.format(date).split("-");
	return `${m}/${d}`;
}
