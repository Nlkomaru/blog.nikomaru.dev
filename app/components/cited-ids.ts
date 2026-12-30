import { createContext } from "react";

/** 本文で引用している文献の id。順番が番号になる。クライアント専用の cite.tsx と分けて置く。 */
export const CitedIdsContext = createContext<string[]>([]);
