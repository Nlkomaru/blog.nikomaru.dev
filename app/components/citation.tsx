import { useEffect, useState } from "react";

const LABELS = { idle: "コピー", copied: "コピーしました", failed: "コピーできませんでした" };

/** 引用用の BibTeX を表示し、コピーできるようにする。 */
export function Citation({ bibtex }: { bibtex: string }) {
	const [state, setState] = useState<keyof typeof LABELS>("idle");
	useEffect(() => {
		if (state === "idle") return;
		const timer = setTimeout(() => setState("idle"), 2000);
		return () => clearTimeout(timer);
	}, [state]);

	async function copy() {
		try {
			await navigator.clipboard.writeText(bibtex);
			setState("copied");
		} catch {
			setState("failed");
		}
	}

	return (
		<section aria-labelledby="citation" className="mt-20">
			<div className="flex items-center justify-between">
				<h2 id="citation" className="text-sm font-bold text-sub">
					この記事を引用
				</h2>
				<button type="button" className="ghost-btn -mr-3" onClick={copy}>
					<span aria-live="polite">{LABELS[state]}</span>
				</button>
			</div>
			<pre className="mt-2 overflow-x-auto rounded-lg bg-wash p-4 font-mono text-[0.8rem] leading-relaxed">
				<code>{bibtex}</code>
			</pre>
		</section>
	);
}
