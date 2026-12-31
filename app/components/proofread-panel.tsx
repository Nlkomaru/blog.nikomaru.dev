import { type Suggestion, suggestionDiff } from "../lib/proofread";
import { useSuggestionPlaces } from "./suggestion-places";

interface ProofreadPanelProps {
	/** 「校正」か「改善」。 */
	title: string;
	suggestions: Suggestion[];
	onApply: (suggestions: Suggestion[]) => void;
	onDismiss: (suggestions: Suggestion[]) => void;
}

/** 校正や改善の提案。1 件ずつ、またはまとめて本文に反映する。 */
export function ProofreadPanel({ title, suggestions, onApply, onDismiss }: ProofreadPanelProps) {
	const { active, setActive, listRef, show } = useSuggestionPlaces(suggestions);
	return (
		<section aria-labelledby="proofread-panel">
			<div className="flex items-center">
				<h2 id="proofread-panel" className="mr-auto text-sm font-bold text-sub">
					{title} {suggestions.length}件
				</h2>
				<button type="button" className="ghost-btn px-2" onClick={() => onDismiss(suggestions)}>
					閉じる
				</button>
				<button type="button" className="ghost-btn px-2" onClick={() => onApply(suggestions)}>
					すべて反映
				</button>
			</div>
			<ul ref={listRef} className="mt-2 space-y-3 text-xs leading-relaxed">
				{suggestions.map((suggestion) => {
					const { head, removed, added, tail } = suggestionDiff(suggestion);
					return (
						<li
							key={suggestion.before}
							className="suggestion"
							data-active={suggestion.before === active}
							onPointerEnter={() => setActive(suggestion.before)}
							onFocus={() => setActive(suggestion.before)}
						>
							<button
								type="button"
								title="本文の場所を表示"
								className="block w-full cursor-pointer text-left"
								onClick={() => show(suggestion.before)}
							>
								{head}
								{removed && <del className="text-taken">{removed}</del>}
								{added && <ins className="font-bold no-underline">{added}</ins>}
								{tail}
								<span className="mt-1 block text-sub">{suggestion.reason}</span>
							</button>
							<div className="-mr-2 flex justify-end">
								<button
									type="button"
									className="ghost-btn px-2"
									onClick={() => onDismiss([suggestion])}
								>
									無視
								</button>
								<button
									type="button"
									className="ghost-btn px-2"
									onClick={() => onApply([suggestion])}
								>
									反映
								</button>
							</div>
						</li>
					);
				})}
			</ul>
		</section>
	);
}
