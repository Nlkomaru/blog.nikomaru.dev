const jstDateFormatter = new Intl.DateTimeFormat("ja-JP", {
	timeZone: "Asia/Tokyo",
	year: "numeric",
	month: "numeric",
	day: "numeric",
});

/**
 * ISO 8601 日時文字列を日本時間（Asia/Tokyo）の `YYYY/M/D` 形式に整形する。
 * SSR（UTC）とブラウザで日付がずれないようタイムゾーンを固定する。
 */
export function formatDate(iso: string): string {
	if (!iso) return iso;
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return iso;
	return jstDateFormatter.format(date);
}
