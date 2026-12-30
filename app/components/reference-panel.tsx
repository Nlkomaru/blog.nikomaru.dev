import { useState } from "react";
import { parseBibtex, type Reference, summarizeReference } from "../lib/bibliography";

interface ReferencePanelProps {
	references: Reference[];
	/** 本文で引用している id。順番が番号になる。 */
	cited: string[];
	onAdd: (references: Reference[]) => void;
	onInsert: (id: string) => void;
	onRemove: (id: string) => void;
}

/** 編集画面の文献一覧。BibTeX を貼ると追加され、項目を押すと本文に引用が入る。 */
export function ReferencePanel({
	references,
	cited,
	onAdd,
	onInsert,
	onRemove,
}: ReferencePanelProps) {
	const [draft, setDraft] = useState("");
	const numbered = references
		.map((reference) => ({
			...summarizeReference(reference),
			number: cited.indexOf(reference.id) + 1,
		}))
		// 引用済みを番号順に、まだ引用していないものを後ろに並べる。
		.sort((a, b) => (a.number || Infinity) - (b.number || Infinity) || 0);

	function onDraftChange(text: string) {
		const entries = parseBibtex(text);
		if (entries.length > 0) onAdd(entries);
		setDraft(entries.length > 0 ? "" : text);
	}

	return (
		<aside aria-labelledby="references-panel" className="reference-panel">
			<h2 id="references-panel" className="text-sm font-bold text-sub">
				文献
			</h2>
			<textarea
				aria-label="BibTeX"
				placeholder="BibTeX を貼り付けて追加"
				rows={2}
				spellCheck={false}
				className="mt-2 w-full resize-none rounded-lg bg-wash px-3 py-2 font-mono text-xs leading-relaxed placeholder:font-sans placeholder:text-sub"
				value={draft}
				onChange={(e) => onDraftChange(e.target.value)}
			/>
			{draft.trim() && (
				<p role="status" className="mt-1 text-xs text-sub">
					@misc{"{…}"} のように、閉じ括弧まで入力してください
				</p>
			)}
			<ul className="mt-3 space-y-1 text-xs leading-relaxed">
				{numbered.map(({ id, number, title, authors, year }) => (
					<li key={id} className="flex items-start">
						<button
							type="button"
							className="reference-item"
							title={`本文に引用を入れる: ${id}`}
							// 本文のカーソル位置を保つ。
							onMouseDown={(e) => e.preventDefault()}
							onClick={() => onInsert(id)}
						>
							<span className="w-6 shrink-0 tabular-nums text-sub">
								{number ? `[${number}]` : "–"}
							</span>
							<span className="min-w-0">
								<span className="line-clamp-2 break-words">{title}</span>
								<span className="line-clamp-1 text-sub">
									{[authors, year].filter(Boolean).join(", ")}
								</span>
							</span>
						</button>
						<button
							type="button"
							aria-label={`文献「${title}」を削除`}
							className="ghost-btn px-2"
							onClick={() => onRemove(id)}
						>
							×
						</button>
					</li>
				))}
			</ul>
		</aside>
	);
}
