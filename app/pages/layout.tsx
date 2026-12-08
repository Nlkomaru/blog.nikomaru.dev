import "../styles/app.css";
import { Link, useShared } from "@void/react";
import type { ReactNode } from "react";

export default function Layout({ children }: { children: ReactNode }) {
	const { session } = useShared();
	return (
		<div className="page">
			<header className="flex items-baseline gap-5 py-8 text-sm sm:py-10">
				<Link href="/" className="mr-auto font-bold text-ink no-underline">
					blog.nikomaru.dev
				</Link>
				{session?.isAuthor && (
					<Link href="/posts/new" className="nav-link">
						新規
					</Link>
				)}
				<Link href="/auth/sign-in" className="nav-link">
					{session ? session.name : "ログイン"}
				</Link>
			</header>
			<main className="pb-24">{children}</main>
		</div>
	);
}
