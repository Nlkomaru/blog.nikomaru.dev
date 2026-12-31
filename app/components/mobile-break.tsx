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

/** 広い画面で編集していても入れた場所が分かるように、記号を出す。 */
function MobileBreakEditor() {
	return (
		<>
			<span className="mobile-break" title="スマホだけの改行">
				↵
			</span>
			<br className="sm:hidden" />
		</>
	);
}

const descriptor: JsxComponentDescriptor = {
	name: "MobileBreak",
	kind: "text",
	props: [],
	hasChildren: false,
	Editor: MobileBreakEditor,
};

/** カーソルの位置、または選んだ文字の後ろに `<MobileBreak />` を入れる。 */
export function insertMobileBreak(realm: Realm) {
	realm.getValue(activeEditor$)?.update(
		() => {
			const selection = lexical.$getSelection();
			if (!lexical.$isRangeSelection(selection)) return;
			// 選んだままだと、選んだ文字と置き換わってしまう。
			const { key, offset, type } = selection.isBackward() ? selection.anchor : selection.focus;
			selection.anchor.set(key, offset, type);
			selection.focus.set(key, offset, type);
		},
		{ onUpdate: () => realm.pub(insertJsx$, { kind: "text", name: "MobileBreak", props: {} }) },
	);
}

/** エディタで `<MobileBreak />` を扱う。`jsxPlugin` より後ろに置く。 */
export const mobileBreakPlugin = realmPlugin({
	init(realm) {
		realm.pub(jsxComponentDescriptors$, [...realm.getValue(jsxComponentDescriptors$), descriptor]);
		realm.pub(createActiveEditorSubscription$, (editor) =>
			editor.registerCommand(
				lexical.KEY_ENTER_COMMAND,
				(event) => {
					if (!event?.shiftKey || !(event.ctrlKey || event.metaKey)) return false;
					event.preventDefault();
					insertMobileBreak(realm);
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
