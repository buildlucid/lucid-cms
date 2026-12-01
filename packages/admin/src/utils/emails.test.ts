import { describe, expect, test } from "vitest";
import { buildSafeEmailHtml } from "./emails";

const html = `<html><head><style>
@media (prefers-color-scheme: dark) { .text { color: #F1F1F1; } }
@media screen and (prefers-color-scheme:light) { .text { color: #0A0A0A; } }
</style></head><body><p class="text">Hello</p></body></html>`;

describe("buildSafeEmailHtml", () => {
	test("applies only the chosen scheme's styles, whatever the device uses", () => {
		const dark = buildSafeEmailHtml(html, "dark");
		expect(dark).toContain(
			"@media (min-width: 0px) { .text { color: #F1F1F1; } }",
		);
		expect(dark).toContain(
			"@media screen and (max-width: 0px) { .text { color: #0A0A0A; } }",
		);

		const light = buildSafeEmailHtml(html, "light");
		expect(light).toContain(
			"@media (max-width: 0px) { .text { color: #F1F1F1; } }",
		);
		expect(light).not.toContain("prefers-color-scheme");
	});
});
