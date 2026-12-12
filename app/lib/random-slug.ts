const SLUG_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";

/**
 * URL 安全なランダム英小文字＋数字のスラッグを生成する。
 * `crypto.getRandomValues` とリジェクションサンプリングを使い、文字出現率の偏りを防ぐ。
 */
export function generateRandomSlug(length = 10): string {
	const targetLength = Math.max(1, Math.floor(length));
	const alphabetLen = SLUG_ALPHABET.length;
	const maxUnbiased = Math.floor(256 / alphabetLen) * alphabetLen;
	const buf = new Uint8Array(targetLength * 2);
	let result = "";

	while (result.length < targetLength) {
		crypto.getRandomValues(buf);
		for (const byte of buf) {
			if (byte >= maxUnbiased) continue;
			result += SLUG_ALPHABET[byte % alphabetLen];
			if (result.length === targetLength) break;
		}
	}
	return result;
}
