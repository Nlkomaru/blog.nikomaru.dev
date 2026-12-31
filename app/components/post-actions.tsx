import { useRouter } from "@void/react";
import { useState } from "react";
import { FetchError, fetch } from "void/client";
import { usePopover } from "./use-popover";

interface PostActionsProps {
	uuid: string;
	title: string;
	/** 「下書きに戻す」も出すか。エディタには公開状態の切り替えが別にある。 */
	canUnpublish?: boolean;
	disabled?: boolean;
	/** メニューを開く向き。画面の下端に置くときは上へ開く。 */
	menuClassName?: string;
	onError: (message: string) => void;
}

/** 執筆者向けの「下書きに戻す」「削除」を収めたメニュー。どちらもすぐにコミットし、終わったら記事一覧へ移る。 */
export function PostActions({
	uuid,
	title,
	canUnpublish,
	disabled,
	menuClassName = "top-full mt-2",
	onError,
}: PostActionsProps) {
	const router = useRouter();
	const [busy, setBusy] = useState(false);
	const { open, setOpen, close, containerRef, triggerRef } = usePopover();

	async function run(path: "/api/posts/unpublish" | "/api/posts/delete", question: string) {
		close();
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
		<div ref={containerRef} className="relative">
			<button
				ref={triggerRef}
				type="button"
				aria-label="その他の操作"
				aria-expanded={open}
				className="meta-btn"
				disabled={busy || disabled}
				onClick={() => setOpen(!open)}
			>
				<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-4">
					<circle cx="5" cy="12" r="1.75" />
					<circle cx="12" cy="12" r="1.75" />
					<circle cx="19" cy="12" r="1.75" />
				</svg>
			</button>
			{open && (
				<div className={`popover left-0 flex w-max min-w-32 flex-col p-1 ${menuClassName}`}>
					{canUnpublish && (
						<button
							type="button"
							className="popover-item"
							onClick={() => run("/api/posts/unpublish", `「${title}」を下書きに戻しますか？`)}
						>
							下書きに戻す
						</button>
					)}
					<button
						type="button"
						className="popover-item text-taken"
						onClick={() => run("/api/posts/delete", `「${title}」を画像ごと削除しますか？`)}
					>
						削除
					</button>
				</div>
			)}
		</div>
	);
}
