import { type PostDetail, resolveCdnUrl } from "@morinoparty/hagaki";
import type { MDXEditorMethods } from "@morinoparty/hagaki/editor";
import {
	diffRemovedImagePaths,
	imageComponentMarkdown,
	type ImagePathConfig,
} from "@morinoparty/hagaki/markdown";
import {
	getPending,
	hasActive,
	hasErrors,
	removePending,
	subscribe as subscribePending,
	sweepOrphanedErrors,
} from "@morinoparty/hagaki/pending-images";
import { useRouter } from "@void/react";
import {
	type ClipboardEvent,
	type DragEvent,
	lazy,
	Suspense,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { FetchError, fetch } from "void/client";
import { routeUrl } from "void/routes";
import { citedIds, parseBibtex, type Reference, replaceCites } from "../lib/bibliography";
import { isDateOnly, toJstDateOnly } from "../lib/format-date";
import { applySuggestion, type Suggestion } from "../lib/proofread";
import { collectNewImages, handleInsertImage } from "../lib/post-editor-images";
import { CitedIdsContext } from "./cited-ids";
import { DatePicker } from "./date-picker";
import { PostActions } from "./post-actions";
import { ProofreadPanel } from "./proofread-panel";
import { ReferencePanel } from "./reference-panel";

// MDXEditor は client-only なので lazy import で切り出す。
const Editor = lazy(() => import("./editor").then((m) => ({ default: m.Editor })));

// 初回保存直後の `/posts/new` → `/posts/[slug]/edit` 遷移で再マウントされても完了通知を残す。
let pendingSaveNotice: { uuid: string; message: string } | null = null;

/** ドロップした位置がエディタ内なら、そこへカーソルを移す。 */
function placeCaret(root: HTMLElement | null, x: number, y: number) {
	if (!root) return;
	let range: Range | null = null;
	if (document.caretPositionFromPoint) {
		const pos = document.caretPositionFromPoint(x, y);
		if (pos) {
			range = document.createRange();
			range.setStart(pos.offsetNode, pos.offset);
		}
	} else {
		range = document.caretRangeFromPoint?.(x, y) ?? null;
	}
	if (!range || !root.contains(range.startContainer)) return;
	range.collapse(true);
	const selection = document.getSelection();
	selection?.removeAllRanges();
	selection?.addRange(range);
}

function errorMessage(e: unknown): string {
	if (e instanceof FetchError) return String(e.data ?? e.message);
	return e instanceof Error ? e.message : String(e);
}

interface PostEditorProps {
	post: PostDetail;
	/** Whether the post has not been saved to the repository yet. */
	isNew: boolean;
	cdnBaseUrl: string;
	imagePaths: ImagePathConfig;
	/** The post's `reference/*.bib` files. */
	references: Reference[];
}

export function PostEditor({
	post: initial,
	isNew,
	cdnBaseUrl,
	imagePaths,
	references: initialReferences,
}: PostEditorProps) {
	const router = useRouter();
	const editorRef = useRef<MDXEditorMethods | null>(null);
	const insertCiteRef = useRef<((id: string) => void) | null>(null);
	const insertAlignRightRef = useRef<(() => void) | null>(null);
	const fileInputRef = useRef<HTMLInputElement | null>(null);
	const [post, setPost] = useState<PostDetail>(initial);
	// The body as it lives on GitHub; diffed at save time to delete removed images.
	const [committedBody, setCommittedBody] = useState(initial.body);
	const [references, setReferences] = useState(initialReferences);
	const [committedReferences, setCommittedReferences] = useState(initialReferences);
	const [savedDraft, setSavedDraft] = useState(Boolean(initial.draft));
	const [editorReady, setEditorReady] = useState(false);
	const [status, setStatus] = useState<{ error: boolean; message: string } | null>(() => {
		if (pendingSaveNotice?.uuid === initial.uuid) {
			const { message } = pendingSaveNotice;
			pendingSaveNotice = null;
			return { error: false, message };
		}
		return null;
	});
	const handleEditorReady = useCallback(() => setEditorReady(true), []);
	const [saving, setSaving] = useState(false);
	const [proofreading, setProofreading] = useState(false);
	const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
	const sideRef = useRef<HTMLElement | null>(null);
	const [imagesEncoding, setImagesEncoding] = useState(false);
	const [imagesFailed, setImagesFailed] = useState(false);
	const updatePost = (patch: Partial<PostDetail>) =>
		setPost((current) => ({ ...current, ...patch }));

	const citedKey = citedIds(post.body).join(" ");
	// 本文の編集のたびに、すべての引用を描き直さないようにする。
	const cited = useMemo(() => citedKey.split(" ").filter(Boolean), [citedKey]);

	const isDraft = Boolean(post.draft);
	const setDraft = (draft: boolean) => updatePost({ draft: draft ? true : undefined });
	const slug = post.slug;
	const [today] = useState(() => toJstDateOnly(new Date()));
	const displayDate =
		typeof post.option?.date === "string" && isDateOnly(post.option.date)
			? post.option.date
			: post.created
				? toJstDateOnly(post.created)
				: today;

	function setDateOverride(value: string) {
		updatePost({ option: { ...post.option, date: value } });
	}

	useEffect(() => {
		const update = () => {
			setImagesEncoding(hasActive());
			setImagesFailed(hasErrors());
		};
		update();
		return subscribePending(update);
	}, []);

	async function insertImageFile(file: File) {
		// エディタ読み込み完了前は本文へ挿入できず保留画像だけが孤立するため実行しない。
		if (!editorRef.current) return;
		try {
			const attrs = await handleInsertImage(file);
			const markdown = `${imageComponentMarkdown(attrs)}\n`;
			editorRef.current.focus(
				() => {
					editorRef.current?.insertMarkdown(markdown);
				},
				{ defaultSelection: "rootEnd" },
			);
		} catch (e) {
			const message = e instanceof Error ? e.message : String(e);
			setStatus({ error: true, message });
		}
	}

	/** 同じ id の文献は、貼り直した内容で置き換える。 */
	function addReferences(added: Reference[]) {
		setReferences((current) => [
			...new Map(
				[...current, ...added].map(({ id, bibtex }) => [id, { id, bibtex }] as const),
			).values(),
		]);
	}

	/** 文献の原文を編集する。id が変わった場合は本文の `<Cite />` も更新する。 */
	function updateReference(previousId: string, updated: Reference) {
		setReferences((current) => {
			const replaced = current.map((reference) =>
				reference.id === previousId ? updated : reference,
			);
			return [...new Map(replaced.map(({ id, bibtex }) => [id, { id, bibtex }] as const)).values()];
		});
		if (previousId !== updated.id && cited.includes(previousId)) {
			replaceBody(
				replaceCites(post.body, (cite, source) =>
					cite === previousId ? `<Cite id="${updated.id}" />` : source,
				),
			);
		}
	}

	function insertCites(ids: string[]) {
		editorRef.current?.focus(
			() => {
				for (const id of ids) insertCiteRef.current?.(id);
			},
			{ defaultSelection: "rootEnd" },
		);
	}

	function replaceBody(body: string) {
		editorRef.current?.setMarkdown(body);
		updatePost({ body });
	}

	async function onProofread() {
		setProofreading(true);
		setStatus(null);
		try {
			const found = await fetch("/api/posts/proofread", {
				method: "POST",
				body: { body: post.body },
			});
			setSuggestions(found.suggestions);
			if (found.suggestions.length === 0) {
				setStatus({ error: false, message: "直したほうがよい箇所は見つかりませんでした" });
			}
			// 狭い画面では本文の下に出るので、見える位置まで送る。
			requestAnimationFrame(() => sideRef.current?.scrollIntoView({ block: "nearest" }));
		} catch (e) {
			setStatus({ error: true, message: errorMessage(e) });
		} finally {
			setProofreading(false);
		}
	}

	function dismissSuggestions(done: Suggestion[]) {
		setSuggestions((current) => current.filter((suggestion) => !done.includes(suggestion)));
	}

	function applySuggestions(accepted: Suggestion[]) {
		let body = post.body;
		let skipped = 0;
		for (const suggestion of accepted) {
			const next = applySuggestion(body, suggestion);
			if (next === null) skipped++;
			else body = next;
		}
		if (body !== post.body) replaceBody(body);
		dismissSuggestions(accepted);
		setStatus(
			skipped > 0
				? { error: true, message: `本文が変わっていたため、${skipped}件は反映できませんでした` }
				: null,
		);
	}

	function removeReference(id: string) {
		if (cited.includes(id)) {
			if (!window.confirm("本文中の引用も一緒に消えます。この文献を削除しますか？")) return;
			const body = replaceCites(post.body, (cite, source) => (cite === id ? "" : source));
			replaceBody(body);
		}
		setReferences((current) => current.filter((reference) => reference.id !== id));
	}

	/** 本文に貼った BibTeX は文献に加えて引用を入れる。それ以外なら false。 */
	function takeBibtex(text: string): boolean {
		const entries = text.trimStart().startsWith("@") ? parseBibtex(text) : [];
		if (entries.length === 0) return false;
		addReferences(entries);
		insertCites([...new Set(entries.map(({ id }) => id))]);
		return true;
	}

	async function takeFiles(files: File[]) {
		for (const file of files) {
			if (file.name.endsWith(".bib")) takeBibtex(await file.text());
			else await insertImageFile(file);
		}
	}

	/** 画像・BibTeX のペーストとドロップを、エディタより先に受け取る。 */
	function onBodyTransfer(event: ClipboardEvent | DragEvent) {
		// コードブロックには BibTeX もそのまま貼れるようにする。
		if ((event.target as Element).closest(".cm-editor")) return;
		const data = "clipboardData" in event ? event.clipboardData : event.dataTransfer;
		const files = [...data.files].filter(
			({ type, name }) => type.startsWith("image/") || name.endsWith(".bib"),
		);
		if (files.length > 0) {
			if ("clientX" in event) {
				const root = (event.currentTarget as HTMLElement).querySelector<HTMLElement>(
					'[contenteditable="true"]',
				);
				placeCaret(root, event.clientX, event.clientY);
			}
			void takeFiles(files);
		} else if (!("clipboardData" in event) || !takeBibtex(data.getData("text/plain"))) {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
	}

	async function onSave() {
		setSaving(true);
		setStatus(null);
		try {
			const { uuid, body } = post;
			const images = await collectNewImages(body, committedBody);
			const deletePaths = diffRemovedImagePaths(committedBody, body, imagePaths);
			const { commitSha } = await fetch("/api/posts/commit", {
				method: "POST",
				body: {
					post: { ...post, slug },
					images,
					deletePaths,
					references: references === committedReferences ? undefined : references,
				},
			});
			// コミットに載った分だけ pending を破棄する。clearAll だと保存中に挿入された画像まで消える。
			setCommittedBody(body);
			setCommittedReferences(references);
			setSavedDraft(isDraft);
			for (const { imageId } of images) removePending(imageId);
			const savedMessage = `${isDraft ? "下書きを保存しました" : "保存しました"} (${commitSha.slice(0, 7)})`;
			if (isNew) pendingSaveNotice = { uuid, message: savedMessage };
			setStatus({ error: false, message: savedMessage });
			// Pin the uuid in the URL so a reload before the CDN manifest
			// catches up reuses it instead of minting a duplicate article.
			await router.visit(routeUrl("/posts/[slug]/edit", { params: { slug }, query: { uuid } }), {
				replace: true,
				// Same page: a transition would only freeze the editor while typing goes on.
				viewTransition: false,
			});
		} catch (e) {
			setStatus({ error: true, message: errorMessage(e) });
		} finally {
			setSaving(false);
		}
	}

	return (
		<section className="flex flex-col">
			{/* textarea so long titles wrap like the published heading; newlines are not allowed. */}
			<textarea
				aria-label="タイトル"
				placeholder="タイトル"
				rows={1}
				className="bare-input post-title text-[1.45rem] leading-[1.45] [field-sizing:content] sm:text-[1.6rem]"
				value={post.title}
				onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
				onChange={(e) => updatePost({ title: e.target.value.replace(/\s*\n\s*/g, " ") })}
			/>
			<div className="mt-3">
				<DatePicker value={displayDate} today={today} onChange={setDateOverride} />
			</div>
			<div
				className="mt-8"
				onPasteCapture={onBodyTransfer}
				onDropCapture={onBodyTransfer}
				onDragOver={(e) => e.dataTransfer.types.includes("Files") && e.preventDefault()}
			>
				<Suspense fallback={<p className="text-sub">エディタを読み込んでいます</p>}>
					<CitedIdsContext value={cited}>
						<Editor
							editorRef={editorRef}
							insertCiteRef={insertCiteRef}
							insertAlignRightRef={insertAlignRightRef}
							onReady={handleEditorReady}
							markdown={post.body}
							onChange={(body) => {
								// 本文から消えた失敗画像を回収し、保存ボタンが永久に無効化されるのを防ぐ。
								sweepOrphanedErrors(body);
								updatePost({ body });
							}}
							onError={(e) =>
								setStatus({ error: true, message: e instanceof Error ? e.message : String(e) })
							}
							// 未コミットの画像はメモリ上の object URL、コミット済みは下書きでも読める認証付き API。
							imagePreviewUrlFor={(id) =>
								getPending(id)?.previewUrl ??
								`/api/posts/image?uuid=${encodeURIComponent(post.uuid)}&id=${encodeURIComponent(id)}`
							}
							onImagePreview={async (src) => resolveCdnUrl(src, cdnBaseUrl)}
						/>
					</CitedIdsContext>
				</Suspense>
			</div>
			<aside ref={sideRef} className="editor-side">
				{suggestions.length > 0 && (
					<ProofreadPanel
						suggestions={suggestions}
						onApply={applySuggestions}
						onDismiss={dismissSuggestions}
					/>
				)}
				<ReferencePanel
					references={references}
					cited={cited}
					onAdd={addReferences}
					onUpdate={updateReference}
					onInsert={(id) => insertCites([id])}
					onRemove={removeReference}
				/>
			</aside>
			<div className="sticky bottom-0 mt-8 flex flex-col gap-2 bg-paper py-4">
				{(imagesFailed || status?.message) && (
					<span
						role="status"
						className={`text-sm ${imagesFailed || status?.error ? "text-taken" : "text-sub"}`}
					>
						{imagesFailed ? "画像の変換に失敗しています" : status?.message}
					</span>
				)}
				<div className="flex flex-wrap items-center gap-3">
					<input
						ref={fileInputRef}
						type="file"
						accept="image/*"
						multiple
						className="hidden"
						onChange={(e) => {
							const files = Array.from(e.target.files ?? []);
							for (const file of files) void insertImageFile(file);
							e.target.value = "";
						}}
					/>
					<button
						type="button"
						className="ghost-btn"
						disabled={!editorReady}
						onClick={() => fileInputRef.current?.click()}
					>
						<svg
							aria-hidden="true"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							strokeLinejoin="round"
							className="size-4 shrink-0"
						>
							<path d="M16 5h6" />
							<path d="M19 2v6" />
							<path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5" />
							<path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
							<circle cx="9" cy="9" r="2" />
						</svg>
						<span>画像</span>
					</button>
					<button
						type="button"
						className="ghost-btn"
						disabled={!editorReady}
						onClick={() =>
							editorRef.current?.focus(() => insertAlignRightRef.current?.(), {
								defaultSelection: "rootEnd",
							})
						}
					>
						<svg
							aria-hidden="true"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							className="size-4 shrink-0"
						>
							<path d="M3 5h18" />
							<path d="M9 12h12" />
							<path d="M7 19h14" />
						</svg>
						<span>右揃え</span>
					</button>
					<button
						type="button"
						className="ghost-btn"
						disabled={!editorReady || proofreading || !post.body.trim()}
						onClick={onProofread}
					>
						{proofreading ? "校正中" : "校正"}
					</button>
					{!isNew && (
						<PostActions
							uuid={post.uuid}
							title={initial.title || slug}
							disabled={saving}
							onError={(message) => setStatus({ error: true, message })}
						/>
					)}
					<div className="ml-auto flex items-center gap-3">
						<div role="radiogroup" aria-label="公開状態" className="segmented">
							<button
								type="button"
								role="radio"
								aria-checked={isDraft}
								className="segmented-item"
								onClick={() => setDraft(true)}
							>
								下書き
							</button>
							<button
								type="button"
								role="radio"
								aria-checked={!isDraft}
								className="segmented-item"
								onClick={() => setDraft(false)}
							>
								みんなに公開
							</button>
						</div>
						<button
							type="button"
							className="btn w-32 px-4 whitespace-nowrap"
							disabled={saving || imagesEncoding || imagesFailed || !post.title.trim()}
							onClick={onSave}
						>
							{saving
								? "保存中"
								: imagesEncoding
									? "画像を処理中"
									: isDraft
										? "下書き保存"
										: isNew || savedDraft
											? "公開"
											: "保存"}
						</button>
					</div>
				</div>
			</div>
		</section>
	);
}
