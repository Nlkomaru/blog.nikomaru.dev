import type { ErrorPageProps } from "@void/react";

export default function ErrorPage({ error }: ErrorPageProps) {
	return (
		<p className="text-sub">
			{error.status}: {error.message}
		</p>
	);
}
