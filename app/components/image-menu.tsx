import {
	type JsxComponentDescriptor,
	type JsxEditorProps,
	jsxComponentDescriptors$,
	realmPlugin,
	useLexicalNodeRemove,
	useMdastNodeUpdater,
} from "@mdxeditor/editor";
import { useEffect, useRef, useState } from "react";
import { IMAGE_STYLES } from "../lib/image-styles";
import { FloatingMenu, MenuButton } from "./floating-menu";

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
	const rest = attributes.filter((a) => a.type !== "mdxJsxAttribute" || a.name !== name);
	// alt は空でも残す。
	return value || name === "alt" ? [...rest, { type: "mdxJsxAttribute", name, value }] : rest;
}

/** 画像をクリックすると、大きさや見た目を選ぶメニューを出す。 */
function ImageEditor({ mdastNode, descriptor }: JsxEditorProps) {
	const { Base } = descriptor as StyledImageDescriptor;
	const update = useMdastNodeUpdater<typeof mdastNode>();
	const remove = useLexicalNodeRemove();
	const ref = useRef<HTMLDivElement | null>(null);
	const altRef = useRef<HTMLInputElement | null>(null);
	const [open, setOpen] = useState(false);
	const { attributes } = mdastNode;
	const alt = readAttribute(attributes, "alt");
	const set = (name: string, value: string) =>
		update({ attributes: writeAttribute(attributes, name, value) });
	const saveAlt = () => {
		const value = altRef.current?.value.trim();
		if (value !== undefined && value !== alt) set("alt", value);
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
			<div onClick={(e) => (e.target as Element).closest("[data-hagaki-img]") && setOpen(true)}>
				<Base
					descriptor={descriptor}
					// ポラロイドの余白に出す文字。記事では ArticleImage が同じことをする。
					mdastNode={{ ...mdastNode, attributes: writeAttribute(attributes, "caption", alt) }}
				/>
			</div>
			{open && (
				<FloatingMenu
					label="画像の見た目"
					className="flex-col items-stretch"
					getAnchor={() => ref.current?.querySelector("[data-hagaki-img]")?.getBoundingClientRect()}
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
									onClick={() => set(name, option.value)}
								>
									{option.label}
								</MenuButton>
							))}
						</div>
					))}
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
