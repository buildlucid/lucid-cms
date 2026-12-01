import { compile } from "html-to-text";

const convert = compile({
	wordwrap: false,
	selectors: [
		{ selector: "img", format: "skip" },
		{ selector: "[style*='display:none']", format: "skip" },
		{ selector: "[style*='display: none']", format: "skip" },
		{ selector: "a", options: { hideLinkHrefIfSameAsText: true } },
	],
});

/**
 * Converts rendered email to text, preserving link destinations and skipping images and preheaders.
 * Collapses repeated blank lines from layout spacers.
 */
const htmlToText = (html: string) =>
	convert(html)
		.replace(/^[^\S\n]+$/gm, "")
		.replace(/\n{3,}/g, "\n\n")
		.trim();

export default htmlToText;
