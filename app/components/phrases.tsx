import { jaModel, Parser } from "budoux";
import type { ReactNode } from "react";

const parser = new Parser(jaModel);

/**
 * 文節の切れ目に `<wbr>` を入れ、そこでだけ改行させる。CSS の `.phrased` と組で使う。
 * 本文のような長い文に使うと行末が不ぞろいになるので、題名や見出し、引用などの短い文に使う。
 */
export function phrases(text: string): ReactNode[] {
	return parser
		.parse(text)
		.flatMap((phrase, i) => (i === 0 ? [phrase] : [<wbr key={`wbr-${i}`} />, phrase]));
}
