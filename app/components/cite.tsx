import {
	insertJsx$,
	jsxComponentDescriptors$,
	type JsxComponentDescriptor,
	type JsxEditorProps,
	realmPlugin,
} from "@mdxeditor/editor";
import { type RefObject, useContext } from "react";
import { CitedIdsContext } from "./cited-ids";

function CiteEditor({ mdastNode }: JsxEditorProps) {
	const ids = useContext(CitedIdsContext);
	const id = mdastNode.attributes.find((a) => a.type === "mdxJsxAttribute" && a.name === "id");
	const number = ids.indexOf(String(id?.value)) + 1;
	return (
		<span className="cite" title={String(id?.value ?? "")}>
			[{number || "?"}]
		</span>
	);
}

const descriptor: JsxComponentDescriptor = {
	name: "Cite",
	kind: "text",
	props: [{ name: "id", type: "string" }],
	hasChildren: false,
	Editor: CiteEditor,
};

interface CitePluginParams {
	/** カーソル位置に `<Cite />` を入れる関数の受け渡し先。 */
	insertRef: RefObject<((id: string) => void) | null>;
}

/** エディタで `<Cite id="…" />` を `[1]` の形で扱う。`jsxPlugin` より後ろに置く。 */
export const citePlugin = realmPlugin<CitePluginParams>({
	init(realm, params) {
		realm.pub(jsxComponentDescriptors$, [...realm.getValue(jsxComponentDescriptors$), descriptor]);
		if (params) {
			params.insertRef.current = (id) =>
				realm.pub(insertJsx$, { kind: "text", name: "Cite", props: { id } });
		}
	},
	// jsxPlugin も再描画のたびに一覧を作り直すため、毎回足す。
	update(realm) {
		realm.pub(jsxComponentDescriptors$, [...realm.getValue(jsxComponentDescriptors$), descriptor]);
	},
});
