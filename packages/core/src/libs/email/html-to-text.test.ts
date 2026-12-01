import { describe, expect, test } from "vitest";
import htmlToText from "./html-to-text.js";

describe("htmlToText", () => {
	test("keeps the copy and link addresses, leaving out images and hidden text", () => {
		const html = `<html><head><style>p { color: red; }</style></head><body>
			<div style="display:none;font-size:1px;">Preview text</div>
			<img src="/logo.png" alt="Lucid CMS">
			<p>Hi Will,</p>
			<p>Line one<br>
Line two</p>
			<p style="border-top:1px solid #E5E5E5;">&nbsp;</p>
			<p><a href="https://example.com/reset">Reset password</a></p>
			<p><a href="https://lucidjs.build">https://lucidjs.build</a></p>
		</body></html>`;

		expect(htmlToText(html)).toBe(
			"Hi Will,\n\nLine one\nLine two\n\nReset password [https://example.com/reset]\n\nhttps://lucidjs.build",
		);
	});
});
