import { useState } from "react";

const AVATAR_CONFIG = {
	sm: { px: 24, fetchSize: 64, boxClass: "size-6", textClass: "text-xs" },
	lg: { px: 64, fetchSize: 160, boxClass: "size-16", textClass: "text-xl" },
} as const;

/**
 * アバター画像 URL を検証・正規化する。
 * `https:` スキームのみ許可し、GitHub Avatars の場合は高解像度ディスプレイ向けに
 * 適切なサイズパラメータ `s` を付与する。
 */
export function formatAvatarUrl(url: string | null | undefined, size: number): string | null {
	if (!url) return null;
	try {
		const parsed = new URL(url);
		if (parsed.protocol !== "https:") return null;
		if (parsed.hostname === "avatars.githubusercontent.com") {
			parsed.searchParams.set("s", String(size));
		}
		return parsed.toString();
	} catch {
		return null;
	}
}

export interface UserAvatarProps {
	/** OAuth 等から取得したアバター画像の URL */
	src: string | null | undefined;
	/** フォールバックのモノグラム生成に使うユーザー名 */
	name: string;
	/** 表示サイズ（ヘッダー用 `"sm"` / サインイン画面用 `"lg"`） */
	size?: "sm" | "lg";
}

/**
 * ユーザーの円形アバターを表示する。
 * 画像 URL が無い場合や読み込みに失敗した場合は、名前の頭文字をモノグラムとして描画する。
 */
export function UserAvatar({ src, name, size = "sm" }: UserAvatarProps) {
	const config = AVATAR_CONFIG[size];
	const resolvedSrc = formatAvatarUrl(src, config.fetchSize);
	// 失敗した URL 自体を保持することで、src が切り替わった際に useEffect なしで再試行できる。
	const [failedSrc, setFailedSrc] = useState<string | null>(null);

	if (resolvedSrc !== null && failedSrc !== resolvedSrc) {
		return (
			<img
				src={resolvedSrc}
				alt=""
				width={config.px}
				height={config.px}
				decoding="async"
				referrerPolicy="no-referrer"
				onError={() => setFailedSrc(resolvedSrc)}
				className={`${config.boxClass} shrink-0 rounded-full bg-wash object-cover ring-1 ring-ink/10`}
			/>
		);
	}

	const initial = (name.trim().charAt(0) || "?").toUpperCase();
	return (
		<span
			aria-hidden="true"
			className={`${config.boxClass} ${config.textClass} inline-flex shrink-0 items-center justify-center rounded-full bg-wash font-bold text-sub ring-1 ring-ink/10 select-none`}
		>
			{initial}
		</span>
	);
}
