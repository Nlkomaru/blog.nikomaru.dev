/** 画像メニューの 1 項目。`<Image />` の属性 `name` に、選んだ `value` を書く。 */
export interface ImageStyle {
	name: string;
	label: string;
	/** `value` が空なら属性を書かない（既定）。 */
	options: { value: string; label: string }[];
}

/**
 * 画像の見た目の一覧。hagaki は属性を `data-<name>` として出力するだけなので、増やすときは
 * ここに足して、app.css の「Image styles」に `[data-<name>="<value>"]` のスタイルを書く。
 */
export const IMAGE_STYLES: ImageStyle[] = [
	{
		name: "size",
		label: "大きさ",
		options: [
			{ value: "small", label: "小" },
			{ value: "medium", label: "中" },
			{ value: "", label: "大" },
		],
	},
	{
		name: "frame",
		label: "見た目",
		options: [
			{ value: "", label: "ふつう" },
			{ value: "border", label: "ふち" },
			{ value: "polaroid", label: "ポラロイド" },
			{ value: "circle", label: "まる" },
		],
	},
	{
		name: "row",
		label: "並べ方",
		options: [
			{ value: "", label: "ふつう" },
			{ value: "next", label: "次の画像と横並び" },
		],
	},
];
