import { describe, expect, test } from "vite-plus/test";
import {
	applySuggestion,
	locateMarkdown,
	parseProofreadCompletion,
	suggestionDiff,
	suggestionsWithin,
	usableSuggestions,
} from "./proofread";

const suggest = (before: string, after: string) => ({ before, after, reason: "" });

describe("usableSuggestions", () => {
	test("keeps exact, unique matches in document order", () => {
		const body = "写真を取る。とても、とても良い。最後の文。";
		const first = suggest("取る", "撮る");
		const last = suggest("最後の文", "最後の一文");
		expect(
			usableSuggestions(body, [
				last,
				suggest("とても", "大変"),
				suggest("ない文", "x"),
				suggest("", "x"),
				suggest("良い", "良い"),
				first,
			]),
		).toEqual([first, last]);
	});

	test("drops a suggestion that overlaps an earlier one", () => {
		const body = "写真を取っていきたい。";
		const first = suggest("写真を取って", "写真を撮って");
		expect(usableSuggestions(body, [first, suggest("取っていきたい", "撮りたい")])).toEqual([
			first,
		]);
	});

	test("never changes code, tags or URLs", () => {
		const body =
			'前<Cite id="abc" />後 `code x` [リンク](https://a.example/x)\n\n```\nfenced\n```\n\n:::note\n中身\n:::';
		for (const [before, after] of [
			["abc", "abd"],
			['前<Cite id="abc" />後', "前後"],
			["code x", "code y"],
			["a.example", "b.example"],
			["fenced", "Fenced"],
			[":::note", ":::tip"],
		] as const) {
			expect(usableSuggestions(body, [suggest(before, after)])).toEqual([]);
		}
		const around = suggest('前<Cite id="abc" />後', '前に<Cite id="abc" />後');
		const label = suggest("リンク", "リンク先");
		expect(usableSuggestions(body, [around, label])).toEqual([around, label]);
	});
});

describe("applySuggestion", () => {
	test("replaces the text literally", () => {
		expect(applySuggestion("a b c", suggest("b", "$& $1"))).toBe("a $& $1 c");
	});

	test("refuses when the text is gone or no longer unique", () => {
		expect(applySuggestion("a c", suggest("b", "x"))).toBeNull();
		expect(applySuggestion("b b", suggest("b", "x"))).toBeNull();
	});
});

describe("suggestionDiff", () => {
	test("shows only the changed characters with nearby context", () => {
		expect(
			suggestionDiff(
				suggest(
					"これから、このカメラを使っていろいろな写真を取っていきたいと思っています。",
					"これから、このカメラを使っていろいろな写真を撮っていきたいと思っています。",
				),
			),
		).toEqual({
			head: "…を使っていろいろな写真を",
			removed: "取",
			added: "撮",
			tail: "っていきたいと思っていま…",
		});
	});

	test("handles pure insertions and deletions of repeated characters", () => {
		expect(suggestionDiff(suggest("ああ", "あああ"))).toEqual({
			head: "ああ",
			removed: "",
			added: "あ",
			tail: "",
		});
		expect(suggestionDiff(suggest("にをお", "にお"))).toMatchObject({ removed: "を", added: "" });
	});
});

describe("parseProofreadCompletion", () => {
	test("parses valid structured completion responses", () => {
		const suggestions = [{ before: "取る", after: "撮る", reason: "誤変換" }];
		const data = {
			choices: [
				{
					finish_reason: "stop",
					message: { content: JSON.stringify({ suggestions }) },
				},
			],
		};
		expect(parseProofreadCompletion(data)).toEqual(suggestions);
	});

	test("rejects truncated, empty, invalid JSON, or malformed items", () => {
		expect(() =>
			parseProofreadCompletion({
				choices: [{ finish_reason: "length", message: { content: '{"suggestions":[]}' } }],
			}),
		).toThrow("length");
		expect(() => parseProofreadCompletion({ choices: [] })).toThrow("no usable output");
		expect(() =>
			parseProofreadCompletion({
				choices: [{ finish_reason: "stop", message: { content: "  " } }],
			}),
		).toThrow("empty content");
		expect(() =>
			parseProofreadCompletion({
				choices: [{ finish_reason: "stop", message: { content: "{not json" } }],
			}),
		).toThrow("invalid JSON");
		expect(() =>
			parseProofreadCompletion({
				choices: [{ finish_reason: "stop", message: { content: '{"items":[]}' } }],
			}),
		).toThrow("missing suggestions array");
		expect(() =>
			parseProofreadCompletion({
				choices: [
					{
						finish_reason: "stop",
						message: { content: '{"suggestions":[{"before":"a","after":1,"reason":"x"}]}' },
					},
				],
			}),
		).toThrow("invalid suggestion item");
	});
});

describe("suggestionsWithin", () => {
	const selection = "太字とリンクのある文。次の文。";

	test("matches the selected text against its Markdown source", () => {
		const inside = suggest("**太字**と[リンク](https://a.example/)のある文。", "太字の文。");
		expect(suggestionsWithin(selection, [inside, suggest("次の文。", "続く文。")])).toHaveLength(2);
	});

	test("drops changes outside the selection or to the line structure", () => {
		expect(
			suggestionsWithin(selection, [
				suggest("前の文。", "x"),
				suggest("次の文。選んでいない文。", "x"),
				suggest("次の文。", "次の\n\n文。"),
			]),
		).toEqual([]);
	});
});

describe("locateMarkdown", () => {
	test("finds a Markdown passage across text nodes", () => {
		expect(
			locateMarkdown(
				["前。", "太い", "文字と", "リンク", "です。"],
				'**太い**文字と[リンク](/x)<Cite id="a" />',
			),
		).toEqual({ start: { index: 1, offset: 0 }, end: { index: 3, offset: 3 } });
		expect(locateMarkdown(["a b", "c"], "b\nc")).toEqual({
			start: { index: 0, offset: 2 },
			end: { index: 1, offset: 1 },
		});
	});

	test("returns null when the passage is gone", () => {
		expect(locateMarkdown(["本文"], "別の文")).toBeNull();
		expect(locateMarkdown(["本文"], "**")).toBeNull();
	});
});
