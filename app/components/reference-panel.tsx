import { useState } from "react";
import { FetchError, fetch } from "void/client";
import { extractReferenceRequest } from "../lib/bibtex-from-url";
import { parseBibtex, type Reference, summarizeReference } from "../lib/bibliography";

interface ReferencePanelProps {
	references: Reference[];
	/** 本文で引用している id。順番が番号になる。 */
	cited: string[];
	onAdd: (references: Reference[]) => void;
	onUpdate: (previousId: string, reference: Reference) => void;
	onInsert: (id: string) => void;
	onRemove: (id: string) => void;
}

function errorMessage(e: unknown): string {
	if (e instanceof FetchError) return String(e.data ?? e.message);
	return e instanceof Error ? e.message : String(e);
}

function SparklesIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			className={className}
		>
			<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
			<path d="M20 3v4" />
			<path d="M22 5h-4" />
			<path d="M4 17v2" />
			<path d="M5 18H3" />
		</svg>
	);
}

function PencilIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			className={className}
		>
			<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
			<path d="m15 5 4 4" />
		</svg>
	);
}

/** 編集画面の文献一覧。BibTeX や URL を含む文章から追加でき、各文献の編集と本文への引用挿入ができる。 */
export function ReferencePanel({
	references,
	cited,
	onAdd,
	onUpdate,
	onInsert,
	onRemove,
}: ReferencePanelProps) {
	const [draft, setDraft] = useState("");
	const [generating, setGenerating] = useState(false);
	const [generateError, setGenerateError] = useState<string | null>(null);
	const [editingId, setEditingId] = useState<string | null>(null);
	const [editingDraft, setEditingDraft] = useState("");

	const pendingRequest = extractReferenceRequest(draft);
	const editingEntries = editingId === null ? [] : parseBibtex(editingDraft);
	const editingValid = editingEntries.length === 1;

	const numbered = references
		.map((reference) => ({
			...summarizeReference(reference),
			bibtex: reference.bibtex,
			number: cited.indexOf(reference.id) + 1,
		}))
		// 引用済みを番号順に、まだ引用していないものを後ろに並べる。
		.sort((a, b) => (a.number || Infinity) - (b.number || Infinity) || 0);

	function onDraftChange(text: string) {
		setGenerateError(null);
		const entries = parseBibtex(text);
		if (entries.length > 0) onAdd(entries);
		setDraft(entries.length > 0 ? "" : text);
	}

	async function onGenerate() {
		if (!pendingRequest || generating) return;
		setGenerating(true);
		setGenerateError(null);
		try {
			const { reference } = await fetch("/api/references/from-url", {
				method: "POST",
				body: { text: pendingRequest.text },
			});
			onAdd([reference]);
			setDraft("");
			setEditingId(reference.id);
			setEditingDraft(reference.bibtex);
		} catch (e) {
			setGenerateError(errorMessage(e));
		} finally {
			setGenerating(false);
		}
	}

	function startEdit(id: string, bibtex: string) {
		if (editingId === id) {
			setEditingId(null);
			setEditingDraft("");
			return;
		}
		setEditingId(id);
		setEditingDraft(bibtex);
	}

	function saveEdit() {
		const entry = editingEntries[0];
		if (!editingId || !editingValid || !entry) return;
		onUpdate(editingId, { id: entry.id, bibtex: entry.bibtex });
		setEditingId(null);
		setEditingDraft("");
	}

	return (
		<section aria-labelledby="references-panel">
			<h2 id="references-panel" className="text-sm font-bold text-sub">
				文献
			</h2>
			<div className="relative mt-2">
				<textarea
					aria-label="BibTeX、または URL を含む文章"
					placeholder="BibTeX、または URL を含む文章"
					rows={2}
					spellCheck={false}
					disabled={generating}
					className="field-sizing-content max-h-48 min-h-14 w-full resize-none rounded-lg bg-wash py-2 pr-9 pl-3 font-mono text-xs leading-relaxed placeholder:font-sans placeholder:text-sub disabled:opacity-60"
					value={draft}
					onChange={(e) => onDraftChange(e.target.value)}
				/>
				<button
					type="button"
					aria-label="入力から BibTeX を生成"
					title="入力から BibTeX を生成"
					disabled={generating || !pendingRequest}
					className="absolute top-1.5 right-1.5 flex size-6 cursor-pointer items-center justify-center rounded-md text-sub hover:bg-paper hover:text-ink disabled:cursor-default disabled:opacity-35"
					onClick={() => void onGenerate()}
				>
					<SparklesIcon className={`size-3.5 ${generating ? "animate-pulse" : ""}`} />
				</button>
			</div>
			{generating ? (
				<p role="status" className="mt-1 text-xs text-sub">
					BibTeX を生成しています
				</p>
			) : generateError ? (
				<p role="status" className="mt-1 text-xs text-taken">
					{generateError}
				</p>
			) : pendingRequest ? (
				<p role="status" className="mt-1 text-xs text-sub">
					右上のアイコンで BibTeX を生成できます
				</p>
			) : draft.trim() ? (
				<p role="status" className="mt-1 text-xs text-sub">
					{draft.includes("@")
						? "@misc{…} のように、閉じ括弧まで入力してください"
						: "文献の URL を含めてください"}
				</p>
			) : null}
			<ul className="mt-3 space-y-1 text-xs leading-relaxed">
				{numbered.map(({ id, bibtex, number, title, authors, year, time }) => (
					<li key={id}>
						<div className="flex items-start">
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
										{[authors, year, time].filter(Boolean).join(", ")}
									</span>
								</span>
							</button>
							<button
								type="button"
								aria-label={`文献「${title}」を編集`}
								aria-expanded={editingId === id}
								className="ghost-btn px-1.5"
								onClick={() => startEdit(id, bibtex)}
							>
								<PencilIcon className="size-3.5" />
							</button>
							<button
								type="button"
								aria-label={`文献「${title}」を削除`}
								className="ghost-btn px-2"
								onClick={() => {
									if (editingId === id) {
										setEditingId(null);
										setEditingDraft("");
									}
									onRemove(id);
								}}
							>
								×
							</button>
						</div>
						{editingId === id && (
							<div className="mt-1 mb-2 rounded-lg bg-wash p-2">
								<textarea
									aria-label={`文献「${title}」の BibTeX`}
									rows={6}
									spellCheck={false}
									className="w-full resize-y rounded-md bg-paper px-2.5 py-2 font-mono text-[11px] leading-relaxed"
									value={editingDraft}
									onChange={(e) => setEditingDraft(e.target.value)}
								/>
								{!editingValid && (
									<p role="status" className="mt-1 text-[11px] text-taken">
										有効な BibTeX エントリを 1 件だけ入力してください
									</p>
								)}
								<div className="mt-2 flex justify-end gap-1.5">
									<button
										type="button"
										className="ghost-btn px-2.5 py-1 text-xs"
										onClick={() => {
											setEditingId(null);
											setEditingDraft("");
										}}
									>
										キャンセル
									</button>
									<button
										type="button"
										className="btn px-3 py-1 text-xs"
										disabled={!editingValid}
										onClick={saveEdit}
									>
										保存
									</button>
								</div>
							</div>
						)}
					</li>
				))}
			</ul>
		</section>
	);
}
