/** `2026-12-05…` → `2026/12/5`. String-based so SSR (UTC) and the browser agree. */
export function formatDate(iso: string): string {
	const [y, m, d] = iso.slice(0, 10).split("-");
	return `${y}/${Number(m)}/${Number(d)}`;
}
