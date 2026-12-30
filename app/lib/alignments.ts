/** 段落の揃え方。`:::<name>` で囲んで保存し、`.aligned[data-align="<name>"]` として表示する。 */
export const ALIGNMENTS = [
	{ name: "center", label: "中央揃え" },
	{ name: "right", label: "右揃え" },
] as const;

export type Alignment = (typeof ALIGNMENTS)[number]["name"];
