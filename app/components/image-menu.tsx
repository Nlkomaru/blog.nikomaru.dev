import {
	type JsxComponentDescriptor,
	type JsxEditorProps,
	jsxComponentDescriptors$,
	realmPlugin,
	useLexicalNodeRemove,
	useMdastNodeUpdater,
} from "@mdxeditor/editor";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { summarizeReference } from "../lib/bibliography";
import { IMAGE_STYLES } from "../lib/image-styles";
import { ReferencesContext } from "./cited-ids";
import { FloatingMenu, MenuButton } from "./floating-menu";
import { ImageFigure } from "./image-figure";

interface StyledImageDescriptor extends JsxComponentDescriptor {
	/** hagaki の、画像を描く部品。 */
	Base: JsxComponentDescriptor["Editor"];
}

type Attributes = JsxEditorProps["mdastNode"]["attributes"];

function readAttribute(attributes: Attributes, name: string): string {
	const attribute = attributes.find((a) => a.type === "mdxJsxAttribute" && a.name === name);
	return typeof attribute?.value === "string" ? attribute.value : "";
}

function writeAttribute(attributes: Attributes, name: string, value: string): Attributes {
	const at = attributes.findIndex((a) => a.type === "mdxJsxAttribute" && a.name === name);
	// alt は空でも残す。
	const written: Attributes =
		value || name === "alt" ? [{ type: "mdxJsxAttribute", name, value }] : [];
	return at < 0 ? [...attributes, ...written] : attributes.toSpliced(at, 1, ...written);
}

/** 次の画像と並べられるか。すぐ後ろが画像でないときと、すでに前の画像の右にあるときは並べられない。 */
function canPairWithNext(editor: Element | null) {
	const block = editor?.parentElement;
	return (
		!!block?.nextElementSibling?.querySelector(":scope > .image-editor") &&
		!block.previousElementSibling?.querySelector(":scope > .image-editor [data-row]")
	);
}

/** 画像をクリックすると、大きさや見た目を選ぶメニューを出す。 */
function ImageEditor({ mdastNode, descriptor }: JsxEditorProps) {
	const { Base } = descriptor as StyledImageDescriptor;
	const update = useMdastNodeUpdater<typeof mdastNode>();
	const remove = useLexicalNodeRemove();
	const ref = useRef<HTMLDivElement | null>(null);
	const altRef = useRef<HTMLInputElement | null>(null);
	const [open, setOpen] = useState(false);
	const references = useContext(ReferencesContext);
	const { attributes } = mdastNode;
	const alt = readAttribute(attributes, "alt");
	const latest = useRef(attributes);
	useLayoutEffect(() => {
		latest.current = attributes;
	}, [attributes]);
	const typedAlt = () => altRef.current?.value.trim() ?? readAttribute(latest.current, "alt");
	// 入力中の説明も一緒に書く。更新の途中でフォーカスが外れると、説明の保存が割り込んで、
	// 画面と Markdown が食い違う。
	const set = (name: string, value: string) => {
		latest.current = writeAttribute(writeAttribute(latest.current, "alt", typedAlt()), name, value);
		update({ attributes: latest.current });
	};
	const saveAlt = () => {
		if (typedAlt() !== readAttribute(latest.current, "alt")) set("alt", typedAlt());
	};

	useEffect(() => {
		if (!open) return;
		const close = () => {
			saveAlt();
			setOpen(false);
		};
		const onDown = (e: PointerEvent) => {
			const target = e.target as Element;
			if (!target.closest("[data-editor-menu]") && !ref.current?.contains(target)) close();
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") close();
		};
		document.addEventListener("pointerdown", onDown);
		document.addEventListener("keydown", onKey);
		document.addEventListener("dragstart", close);
		return () => {
			document.removeEventListener("pointerdown", onDown);
			document.removeEventListener("keydown", onKey);
			document.removeEventListener("dragstart", close);
		};
	});

	return (
		<div ref={ref} className="image-editor" data-open={open || undefined}>
			{/* 画像の余白ではなく、画像そのものを押したときだけ開く。 */}
			<div onClick={(e) => (e.target as Element).closest(".image-figure") && setOpen(true)}>
				<ImageFigure
					alt={alt}
					attributes={Object.fromEntries(
						["size", "frame", "row", "cite"].map((name) => [
							name,
							readAttribute(attributes, name) || undefined,
						]),
					)}
					renderCite={(id, number) => (
						<span className="cite" title={id}>
							{number}
						</span>
					)}
				>
					<Base descriptor={descriptor} mdastNode={mdastNode} />
				</ImageFigure>
			</div>
			{open && (
				<FloatingMenu
					label="画像の見た目"
					className="flex-col items-stretch"
					getAnchor={() => ref.current?.querySelector(".image-figure")?.getBoundingClientRect()}
				>
					{IMAGE_STYLES.map(({ name, label, options }) => (
						<div key={name} role="group" aria-label={label} className="flex items-center">
							<span aria-hidden="true" className="w-12 pl-2 text-xs text-sub">
								{label}
							</span>
							{options.map((option) => (
								<MenuButton
									key={option.value}
									pressed={readAttribute(attributes, name) === option.value}
									{...(option.value === "next" && !canPairWithNext(ref.current)
										? {
												disabled: true,
												title: "すぐ下に、まだ並べていない画像があるときに使えます",
											}
										: {})}
									onClick={() => set(name, option.value)}
								>
									{option.label}
								</MenuButton>
							))}
						</div>
					))}
					{references.length > 0 && (
						<label className="flex items-center">
							<span className="w-12 shrink-0 pl-2 text-xs text-sub">出典</span>
							<select
								className="menu-input max-w-64"
								value={readAttribute(attributes, "cite")}
								onChange={(e) => set("cite", e.target.value)}
							>
								<option value="">なし</option>
								{references.map((reference) => (
									<option key={reference.id} value={reference.id}>
										{summarizeReference(reference).title}
									</option>
								))}
							</select>
						</label>
					)}
					<div className="flex items-center">
						<label className="flex flex-1 items-center">
							<span className="w-12 shrink-0 pl-2 text-xs text-sub">説明</span>
							<input
								ref={altRef}
								defaultValue={alt}
								placeholder="画像の説明"
								className="menu-input"
								onBlur={saveAlt}
								onKeyDown={(e) => {
									if (e.key === "Enter" && !e.nativeEvent.isComposing) saveAlt();
								}}
							/>
						</label>
						<MenuButton onClick={remove}>削除</MenuButton>
					</div>
				</FloatingMenu>
			)}
		</div>
	);
}

/** hagaki の画像にメニューを付ける。`jsxPlugin` より後ろに置く。 */
export const imageMenuPlugin = realmPlugin({
	init: (realm) =>
		realm.pub(jsxComponentDescriptors$, withMenu(realm.getValue(jsxComponentDescriptors$))),
	// jsxPlugin も再描画のたびに一覧を作り直すため、毎回置き換える。
	update: (realm) =>
		realm.pub(jsxComponentDescriptors$, withMenu(realm.getValue(jsxComponentDescriptors$))),
});

function withMenu(descriptors: JsxComponentDescriptor[]): JsxComponentDescriptor[] {
	return descriptors.map((descriptor) =>
		descriptor.name === "Image" && descriptor.Editor !== ImageEditor
			? ({ ...descriptor, Base: descriptor.Editor, Editor: ImageEditor } as StyledImageDescriptor)
			: descriptor,
	);
}
