import { useRouter } from "@void/react";
import { useState } from "react";
import { FetchError, fetch } from "void/client";

interface PostActionsProps {
	uuid: string;
	title: string;
	/** 「下書きに戻す」も出すか。エディタには公開状態の切り替えが別にある。 */
	canUnpublish?: boolean;
	disabled?: boolean;
	onError: (message: string) => void;
}

/** 執筆者向けの「下書きに戻す」「削除」。どちらもすぐにコミットし、終わったら記事一覧へ移る。 */
export function PostActions({ uuid, title, canUnpublish, disabled, onError }: PostActionsProps) {
	const router = useRouter();
	const [busy, setBusy] = useState(false);

	async function run(path: "/api/posts/unpublish" | "/api/posts/delete", question: string) {
		if (!window.confirm(`${question}\n公開ページへの反映には 1〜2 分かかります。`)) return;
		setBusy(true);
		try {
			await fetch(path, { method: "POST", body: { uuid } });
			await router.visit("/");
		} catch (e) {
			onError(e instanceof FetchError ? String(e.data ?? e.message) : String(e));
			setBusy(false);
		}
	}

	return (
		<>
			{canUnpublish && (
				<button
					type="button"
					className="nav-link cursor-pointer text-sm disabled:opacity-40"
					disabled={busy || disabled}
					onClick={() => run("/api/posts/unpublish", `「${title}」を下書きに戻しますか？`)}
				>
					下書きに戻す
				</button>
			)}
			<button
				type="button"
				className="nav-link cursor-pointer text-sm hover:text-taken disabled:opacity-40"
				disabled={busy || disabled}
				onClick={() => run("/api/posts/delete", `「${title}」を画像ごと削除しますか？`)}
			>
				削除
			</button>
		</>
	);
}
