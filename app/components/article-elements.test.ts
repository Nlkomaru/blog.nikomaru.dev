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

	test("breaks at <MobileBreak /> only on narrow screens", () => {
		const br = '<br class="sm:hidden"/>';
		expect(html("a<MobileBreak />b\nc")).toBe(`<p>a${br}b<br/>c</p>`);
		expect(html("> *あ、*<MobileBreak />*い*")).toContain(`<em>あ、</em>${br}<em>い</em>`);
		expect(html("## あ<MobileBreak />い")).toBe(`<h2>あ${br}い</h2>`);
		expect(html("`<MobileBreak />`")).not.toContain("<br");
	});

	test("leaves code blocks alone", () => {
		expect(html("```\na\nb\n```")).not.toContain("<br/>");
	});
});
