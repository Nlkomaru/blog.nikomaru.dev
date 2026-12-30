import "../styles/app.css";
import { Link, useShared } from "@void/react";
import type { ReactNode } from "react";
import { UserAvatar } from "../components/user-avatar";

export default function Layout({ children }: { children: ReactNode }) {
	const { session } = useShared();
	return (
		<div className="page">
			<header className="site-header flex items-center gap-5 py-8 text-sm sm:py-10">
				<Link href="/" className="site-title mr-auto">
					<span aria-hidden="true" className="site-mark" />
					にこまるのぶろぐ
				</Link>
				{session?.isAuthor && (
					<Link href="/posts/new" className="nav-link">
						新規
					</Link>
				)}
				{session ? (
					<Link href="/auth/sign-in" className="user-link">
						<UserAvatar src={session.image} name={session.name} size="sm" />
						<span>{session.name}</span>
					</Link>
				) : (
					<Link href="/auth/sign-in" className="nav-link">
						ログイン
					</Link>
				)}
			</header>
			<main className="pb-24">{children}</main>
		</div>
	);
}
