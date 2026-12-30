import { markdownToReact } from "@morinoparty/hagaki/react/mdx";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vite-plus/test";
import { ARTICLE_COMPONENTS } from "./article-elements";

const html = (source: string) =>
	renderToStaticMarkup(markdownToReact(source, { components: ARTICLE_COMPONENTS }));

describe("ARTICLE_COMPONENTS", () => {
	test("keeps line breaks inside a paragraph", () => {
		expect(html("a\nb")).toBe("<p>a<br/>b</p>");
		expect(html("**a**\n[b\nc](/x)")).toBe(
			'<p><strong>a</strong><br/><a href="/x">b<br/>c</a></p>',
		);
	});

	test("does not double a hard break", () => {
		expect(html("a\\\nb").match(/<br\/>/g)).toHaveLength(1);
		expect(html("a  \nb").match(/<br\/>/g)).toHaveLength(1);
	});

	test("adds no breaks between the blocks of a list item", () => {
		expect(html("- a\n  - b\n- c")).not.toContain("<br/>");
		expect(html("- a\n\n  b")).not.toContain("<br/>");
		expect(html("- **a**\n  b")).toContain("<strong>a</strong><br/>b");
	});

	test("wraps text between phrases", () => {
		expect(html("自動車学校を卒業した")).toBe("<p>自動車学校を<wbr/>卒業した</p>");
		expect(html("# 自動車学校を卒業した")).toBe("<h1>自動車学校を<wbr/>卒業した</h1>");
		expect(html("**自動車学校を卒業した**")).toContain("<strong>自動車学校を<wbr/>卒業した");
		expect(html("`自動車学校を卒業した`")).toContain("<code>自動車学校を卒業した</code>");
	});

	test("leaves code blocks alone", () => {
		expect(html("```\na\nb\n```")).not.toContain("<br/>");
	});
});
