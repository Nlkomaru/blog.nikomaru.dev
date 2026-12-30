import { jaModel, Parser } from "budoux";
import type { ReactNode } from "react";

const parser = new Parser(jaModel);

/** 文節の切れ目に `<wbr>` を入れ、そこでだけ折り返させる。CSS の `.phrased` か `.article` の中で使う。 */
export function phrases(text: string): ReactNode[] {
	return parser
		.parse(text)
		.flatMap((phrase, i) => (i === 0 ? [phrase] : [<wbr key={`wbr-${i}`} />, phrase]));
}
