import {
	activeEditor$,
	createActiveEditorSubscription$,
	insertJsx$,
	jsxComponentDescriptors$,
	type JsxComponentDescriptor,
	lexical,
	realmPlugin,
} from "@mdxeditor/editor";
import type { Realm } from "@mdxeditor/gurx";

/** 改行していないときも入れた場所が分かるように、記号を出す。 */
function SoftBreakEditor() {
	return (
		<>
			<span className="soft-break" title="折り返す位置">
				¦
			</span>
			<wbr />
		</>
	);
}

const descriptor: JsxComponentDescriptor = {
	name: "SoftBreak",
	kind: "text",
	props: [],
	hasChildren: false,
	Editor: SoftBreakEditor,
};

/** カーソルの位置、または選んだ文字の後ろに `<SoftBreak />` を入れる。 */
export function insertSoftBreak(realm: Realm) {
	realm.getValue(activeEditor$)?.update(
		() => {
			const selection = lexical.$getSelection();
			if (!lexical.$isRangeSelection(selection)) return;
			// 選んだままだと、選んだ文字と置き換わってしまう。
			const { key, offset, type } = selection.isBackward() ? selection.anchor : selection.focus;
			selection.anchor.set(key, offset, type);
			selection.focus.set(key, offset, type);
		},
		{ onUpdate: () => realm.pub(insertJsx$, { kind: "text", name: "SoftBreak", props: {} }) },
	);
}

/** エディタで `<SoftBreak />` を扱う。`jsxPlugin` より後ろに置く。 */
export const softBreakPlugin = realmPlugin({
	init(realm) {
		realm.pub(jsxComponentDescriptors$, [...realm.getValue(jsxComponentDescriptors$), descriptor]);
		realm.pub(createActiveEditorSubscription$, (editor) =>
			editor.registerCommand(
				lexical.KEY_ENTER_COMMAND,
				(event) => {
					if (!event?.shiftKey || !(event.ctrlKey || event.metaKey)) return false;
					event.preventDefault();
					insertSoftBreak(realm);
					return true;
				},
				lexical.COMMAND_PRIORITY_CRITICAL,
			),
		);
	},
	// jsxPlugin も再描画のたびに一覧を作り直すため、毎回足す。
	update(realm) {
		realm.pub(jsxComponentDescriptors$, [...realm.getValue(jsxComponentDescriptors$), descriptor]);
	},
});
