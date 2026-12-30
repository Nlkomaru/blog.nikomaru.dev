import { createContext } from "react";
import type { Reference } from "../lib/bibliography";

/** 本文で引用している文献の id。順番が番号になる。クライアント専用の cite.tsx と分けて置く。 */
export const CitedIdsContext = createContext<string[]>([]);

/** 記事に登録されている文献。画像の出典を選ぶときに使う。 */
export const ReferencesContext = createContext<Reference[]>([]);
