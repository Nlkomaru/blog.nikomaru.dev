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
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { FetchError, fetch } from "void/client";
import { routeUrl } from "void/routes";
import { formatDate } from "../lib/format-date";
import { collectNewImages, handleInsertImage } from "../lib/post-editor-images";

// MDXEditor は client-only なので lazy import で切り出す。
const Editor = lazy(() => import("./editor").then((m) => ({ default: m.Editor })));

// 初回保存直後の `/posts/new` → `/posts/[slug]/edit` 遷移で再マウントされても完了通知を残す。
let pendingSaveNotice: { uuid: string; message: string } | null = null;

interface PostEditorProps {
	post: PostDetail;
	/** Whether the post has not been saved to the repository yet. */
	isNew: boolean;
	cdnBaseUrl: string;
	imagePaths: ImagePathConfig;
}

export function PostEditor({ post: initial, isNew, cdnBaseUrl, imagePaths }: PostEditorProps) {
	const router = useRouter();
	const editorRef = useRef<MDXEditorMethods | null>(null);
	const fileInputRef = useRef<HTMLInputElement | null>(null);
	const [post, setPost] = useState<PostDetail>(initial);
	// The body as it lives on GitHub; diffed at save time to delete removed images.
	const [committedBody, setCommittedBody] = useState(initial.body);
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
	const [imagesEncoding, setImagesEncoding] = useState(false);
	const [imagesFailed, setImagesFailed] = useState(false);
	const updatePost = (patch: Partial<PostDetail>) =>
		setPost((current) => ({ ...current, ...patch }));

	const isDraft = Boolean(post.draft);
	const setDraft = (draft: boolean) => updatePost({ draft: draft ? true : undefined });
	const slug = post.slug;
	const dateOverride = typeof post.option?.date === "string" ? post.option.date : "";

	function setDateOverride(value: string) {
		const nextOption = { ...post.option };
		if (value) {
			nextOption.date = value;
		} else {
			delete nextOption.date;
		}
		updatePost({ option: Object.keys(nextOption).length > 0 ? nextOption : undefined });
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

	async function onSave() {
		setSaving(true);
		setStatus(null);
		try {
			const { uuid, body } = post;
			const images = await collectNewImages(body, committedBody);
			const deletePaths = diffRemovedImagePaths(committedBody, body, imagePaths);
			const { commitSha } = await fetch("/api/posts/commit", {
				method: "POST",
				body: { post: { ...post, slug }, images, deletePaths },
			});
			// コミットに載った分だけ pending を破棄する。clearAll だと保存中に挿入された画像まで消える。
			setCommittedBody(body);
			setSavedDraft(isDraft);
			for (const { imageId } of images) removePending(imageId);
			const savedMessage = `${isDraft ? "下書きを保存しました" : "保存しました"} (${commitSha.slice(0, 7)})`;
			if (isNew) pendingSaveNotice = { uuid, message: savedMessage };
			setStatus({ error: false, message: savedMessage });
			// Pin the uuid in the URL so a reload before the CDN manifest
			// catches up reuses it instead of minting a duplicate article.
			await router.visit(routeUrl("/posts/[slug]/edit", { params: { slug }, query: { uuid } }), {
				replace: true,
			});
		} catch (e) {
			const message =
				e instanceof FetchError
					? String(e.data ?? e.message)
					: e instanceof Error
						? e.message
						: String(e);
			setStatus({ error: true, message });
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
			<div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-sub">
				<label className="inline-flex items-center gap-2">
					<span className="text-sub">日付</span>
					<input
						type="date"
						aria-label="書いた日付"
						value={dateOverride}
						onChange={(e) => setDateOverride(e.target.value)}
						className="date-input"
					/>
				</label>
				{dateOverride ? (
					<button type="button" className="nav-link text-xs" onClick={() => setDateOverride("")}>
						自動に戻す
					</button>
				) : (
					<span className="text-xs text-faint">
						{post.created ? `自動 (${formatDate(post.created)})` : "未設定なら保存日"}
					</span>
				)}
			</div>
			<div className="mt-8">
				<Suspense fallback={<p className="text-sub">エディタを読み込んでいます</p>}>
					<Editor
						editorRef={editorRef}
						onReady={handleEditorReady}
						markdown={post.body}
						onChange={(body) => {
							// 本文から消えた失敗画像を回収し、保存ボタンが永久に無効化されるのを防ぐ。
							sweepOrphanedErrors(body);
							updatePost({ body });
						}}
						onInsertImage={handleInsertImage}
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
				</Suspense>
			</div>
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
								公開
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
