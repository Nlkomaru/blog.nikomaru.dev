import { resolveCdnUrl, toUrlSlug, type WikiPostDetail } from "@morinoparty/hagaki";
import { diffRemovedImagePaths } from "@morinoparty/hagaki/markdown";
import {
	getPending,
	hasActive,
	hasErrors,
	removePending,
	subscribe as subscribePending,
	sweepOrphanedErrors,
} from "@morinoparty/hagaki/pending-images";
import { useRouter } from "@void/react";
import { lazy, Suspense, useEffect, useState } from "react";
import { FetchError, fetch } from "void/client";
import { routeUrl } from "void/routes";
import { imagePathsFor } from "../lib/image-paths";
import { collectNewImages, committedImageUrl, handleInsertImage } from "../lib/post-editor-images";

// MDXEditor は client-only なので lazy import で切り出す。
const Editor = lazy(() => import("./editor").then((m) => ({ default: m.Editor })));

interface PostEditorProps {
	post: WikiPostDetail;
	/** Slugs already in use. Non-empty only for a new post, whose slug comes from its title. */
	takenSlugs: string[];
	cdnBaseUrl: string;
}

export function PostEditor({ post: initial, takenSlugs, cdnBaseUrl }: PostEditorProps) {
	const router = useRouter();
	const [post, setPost] = useState<WikiPostDetail>(initial);
	// The body as it lives on GitHub; diffed at save time to delete removed images.
	const [committedBody, setCommittedBody] = useState(initial.body);
	const [status, setStatus] = useState<{ error: boolean; message: string } | null>(null);
	const [saving, setSaving] = useState(false);
	const [imagesEncoding, setImagesEncoding] = useState(false);
	const [imagesFailed, setImagesFailed] = useState(false);
	const updatePost = (patch: Partial<WikiPostDetail>) =>
		setPost((current) => ({ ...current, ...patch }));

	const isNew = !initial.slug;
	const slug = isNew ? toUrlSlug(post.title) : post.slug;
	const slugTaken = takenSlugs.includes(slug);
	// Display only: a Japanese title is an unreadable wall of %XX otherwise.
	let slugLabel = slug;
	try {
		slugLabel = decodeURIComponent(slug);
	} catch {}

	useEffect(() => {
		const update = () => {
			setImagesEncoding(hasActive());
			setImagesFailed(hasErrors());
		};
		update();
		return subscribePending(update);
	}, []);

	async function onSave() {
		setSaving(true);
		setStatus(null);
		try {
			const { uuid, body } = post;
			const images = await collectNewImages(body, committedBody);
			const deletePaths = diffRemovedImagePaths(committedBody, body, imagePathsFor(uuid));
			const { commitSha } = await fetch("/api/posts/commit", {
				method: "POST",
				body: { post: { ...post, slug }, images, deletePaths },
			});
			// コミットに載った分だけ pending を破棄する。clearAll だと保存中に挿入された画像まで消える。
			setCommittedBody(body);
			for (const { imageId } of images) removePending(imageId);
			setStatus({ error: false, message: `保存しました (${commitSha.slice(0, 7)})` });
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
				className="bare-input post-title text-[1.75rem] leading-[1.4] [field-sizing:content] sm:text-[2rem]"
				value={post.title}
				onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
				onChange={(e) => updatePost({ title: e.target.value.replace(/\s*\n\s*/g, " ") })}
			/>
			{isNew && slug && (
				<p className={`mt-2 text-sm break-all ${slugTaken ? "text-taken" : "text-sub"}`}>
					/posts/{slugLabel}
					{slugTaken && " は既に使われています"}
				</p>
			)}
			<textarea
				aria-label="説明"
				placeholder="説明"
				rows={1}
				className="bare-input mt-4 text-sub [field-sizing:content]"
				value={post.description}
				onChange={(e) => updatePost({ description: e.target.value })}
			/>
			<div className="mt-8">
				<Suspense fallback={<p className="text-sub">エディタを読み込んでいます</p>}>
					<Editor
						markdown={post.body}
						onChange={(body) => {
							// 本文から消えた失敗画像を回収し、保存ボタンが永久に無効化されるのを防ぐ。
							sweepOrphanedErrors(body);
							updatePost({ body });
						}}
						onInsertImage={handleInsertImage}
						// 未コミットの画像はメモリ上の object URL、コミット済みは CDN。
						imagePreviewUrlFor={(id) =>
							getPending(id)?.previewUrl ?? committedImageUrl(id, post.uuid, cdnBaseUrl)
						}
						onImagePreview={async (src) => resolveCdnUrl(src, cdnBaseUrl)}
					/>
				</Suspense>
			</div>
			<div className="sticky bottom-0 mt-8 flex items-center justify-end gap-4 bg-paper py-4">
				<span
					role="status"
					className={`mr-auto text-sm ${imagesFailed || status?.error ? "text-taken" : "text-sub"}`}
				>
					{imagesFailed ? "画像の変換に失敗しています" : status?.message}
				</span>
				<button
					type="button"
					className="btn"
					disabled={saving || imagesEncoding || imagesFailed || !slug || slugTaken}
					onClick={onSave}
				>
					{saving ? "保存中" : imagesEncoding ? "画像を処理中" : "保存"}
				</button>
			</div>
		</section>
	);
}
