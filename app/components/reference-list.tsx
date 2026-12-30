import type { ReferenceSummary } from "../lib/bibliography";

/** 記事の末尾に置く文献一覧。本文の `[1]` の飛び先になる。 */
export function ReferenceList({ references }: { references: ReferenceSummary[] }) {
	if (references.length === 0) return null;
	return (
		<section aria-labelledby="references" className="mt-20">
			<h2 id="references" className="text-sm font-bold text-sub">
				参考文献
			</h2>
			<ol className="mt-3 space-y-2 text-sm leading-relaxed">
				{references.map(({ id, authors, title, venue, year, time, url }, i) => (
					<li key={id} id={`ref-${id}`} className="reference-entry">
						<span className="w-8 shrink-0 tabular-nums text-sub">[{i + 1}]</span>
						<span className="min-w-0 break-words">
							{authors && `${authors.replace(/\.$/, "")}. `}
							{url ? (
								<a href={url} className="reference-link">
									{title}
								</a>
							) : (
								title
							)}
							{[venue, year, time].some(Boolean) && (
								<span className="text-sub">. {[venue, year, time].filter(Boolean).join(", ")}</span>
							)}
						</span>
					</li>
				))}
			</ol>
		</section>
	);
}
