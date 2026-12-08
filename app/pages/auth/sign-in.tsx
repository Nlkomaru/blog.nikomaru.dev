import { action, useShared } from "@void/react";
import { useState } from "react";

export default function SignInPage() {
	const { session } = useShared();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function run(path: "/auth/sign-in?signIn" | "/auth/sign-in?signOut") {
		setBusy(true);
		setError(null);
		try {
			const result = await action(path);
			if (!result.ok) setError(result.error.message);
		} catch (e) {
			setError(e instanceof Error ? e.message : String(e));
		} finally {
			setBusy(false);
		}
	}

	return (
		<section className="flex flex-col items-center gap-6 py-16 text-center">
			{session ? (
				<>
					<p>
						{session.name} でサインインしています。
						{!session.isAuthor && "このアカウントには執筆権限がありません。"}
					</p>
					<button
						type="button"
						className="btn"
						disabled={busy}
						onClick={() => run("/auth/sign-in?signOut")}
					>
						サインアウト
					</button>
				</>
			) : (
				<>
					<p>記事を書くには GitHub アカウントでサインインしてください。</p>
					<button
						type="button"
						className="btn"
						disabled={busy}
						onClick={() => run("/auth/sign-in?signIn")}
					>
						GitHub でサインイン
					</button>
				</>
			)}
			{error && (
				<p role="alert" className="text-sm text-sub">
					{error}
				</p>
			)}
		</section>
	);
}
