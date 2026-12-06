import type { CollectionDocument } from "@lucidcms/types";
import { Node } from "@tiptap/core";
import { describe, expect, test } from "vitest";
import {
	generateHtml,
	generateJson,
	generateSourceHtml,
	generateText,
	parseSourceHtml,
} from "./server.js";

describe("generateHtml", () => {
	test("renders hydrated internal links and drops unavailable ones", () => {
		const value = (href: string | null) => ({
			type: "doc",
			content: [
				{
					type: "paragraph",
					content: [
						{
							type: "text",
							text: "About",
							marks: [
								{
									type: "link",
									attrs: {
										kind: "document",
										collectionKey: "pages",
										documentId: 7,
										href,
									},
								},
							],
						},
					],
				},
			],
		});

		expect(generateHtml(value("/about"))).toBe(
			'<p><a href="/about">About</a></p>',
		);
		expect(generateHtml(value(null))).toBe("<p>About</p>");
		expect(generateHtml(value("javascript:alert(1)"))).toBe("<p>About</p>");
	});

	test("renders hydrated variables as escaped scalar text", () => {
		expect(
			generateHtml({
				type: "doc",
				content: [
					{
						type: "paragraph",
						content: [
							{
								type: "lucidVariable",
								attrs: {
									source: "document",
									collectionKey: "contacts",
									documentId: 2,
									fieldKey: "supportEmail",
									value: "support@example.com <help>",
								},
							},
						],
					},
				],
			}),
		).toBe("<p>support@example.com &lt;help&gt;</p>");
	});

	test("renders mentions as escaped, marked labels", () => {
		const value = {
			type: "doc",
			content: [
				{
					type: "paragraph",
					content: [
						{ type: "text", text: "Thanks " },
						{ type: "lucidMention", attrs: { userId: 4, label: "Ada <L>" } },
					],
				},
			],
		};

		expect(generateHtml(value)).toBe(
			'<p>Thanks <span data-lucid-mention="" data-lucid-user-id="4">@Ada &lt;L&gt;</span></p>',
		);
		expect(generateText(value)).toBe("Thanks @Ada <L>");
	});

	test("renders hydrated image, audio and video nodes", () => {
		expect(
			generateHtml({
				type: "doc",
				content: [
					{
						type: "lucidMedia",
						attrs: {
							mediaId: 1,
							media: {
								type: "image",
								src: "/photo.jpg",
								alt: "Photo",
								title: "",
								mimeType: "image/jpeg",
								width: 1200,
								height: 800,
								base64: null,
								averageColor: null,
							},
						},
					},
					{
						type: "lucidMedia",
						attrs: {
							mediaId: 2,
							media: {
								type: "audio",
								src: "/audio.mp3",
								title: "",
								mimeType: "audio/mpeg",
							},
						},
					},
					{
						type: "lucidMedia",
						attrs: {
							mediaId: 3,
							media: {
								type: "video",
								src: "/video.mp4",
								title: "",
								mimeType: "video/mp4",
								sources: [
									{
										src: "/video/playlist.m3u8",
										mimeType: "application/vnd.apple.mpegurl",
									},
									{ src: "/video.mp4", mimeType: "video/mp4" },
								],
								poster: {
									src: "/poster.jpg",
									alt: "",
									title: "",
									mimeType: "image/jpeg",
									width: 1200,
									height: 800,
									base64: null,
									averageColor: null,
								},
							},
						},
					},
				],
			}),
		).toBe(
			'<picture data-lucid-rich-text-picture=""><img data-lucid-rich-text-image="" src="/photo.jpg" alt="Photo" width="1200" height="800" loading="lazy" decoding="async"></picture><audio data-lucid-rich-text-audio="" controls preload="metadata"><source src="/audio.mp3" type="audio/mpeg"></audio><video data-lucid-rich-text-video="" controls preload="metadata" poster="/poster.jpg"><source src="/video/playlist.m3u8" type="application/vnd.apple.mpegurl"><source src="/video.mp4" type="video/mp4"></video>',
		);
	});

	test("passes embedded bricks to the configured brick renderer", () => {
		const document = {
			id: 1,
			collectionKey: "pages",
			version: "latest",
			route: null,
			fields: {},
			bricks: [
				{
					id: 10,
					ref: "callout-ref",
					key: "callout",
					order: 0,
					type: "embedded",
					fields: { heading: "Notice" },
				},
			],
		} satisfies CollectionDocument;

		expect(
			generateHtml(
				{
					type: "doc",
					content: [
						{
							type: "lucidEmbeddedBrick",
							attrs: { ref: "callout-ref" },
						},
					],
				},
				{
					document,
					renderers: {
						brick: ({ node, brick }) =>
							`<aside data-ref="${node.attrs?.ref}">${brick?.key}:${brick?.fields.heading.toUpperCase()}</aside>`,
					},
				},
			),
		).toBe('<aside data-ref="callout-ref">callout:NOTICE</aside>');
	});

	test("renders non-visual media as download links", () => {
		expect(
			generateHtml({
				type: "doc",
				content: [
					{
						type: "lucidMedia",
						attrs: {
							mediaId: 4,
							media: {
								type: "document",
								src: "/guide.pdf",
								title: "Product guide",
								fileName: "guide.pdf",
								mimeType: "application/pdf",
							},
						},
					},
				],
			}),
		).toBe(
			'<a data-lucid-rich-text-file="document" href="/guide.pdf">Product guide</a>',
		);
	});

	test("renders the original image with a removable placeholder", () => {
		expect(
			generateHtml({
				type: "doc",
				content: [
					{
						type: "lucidMedia",
						attrs: {
							mediaId: 5,
							media: {
								type: "image",
								src: "/photo.jpg",
								alt: "Photo",
								title: "Photo",
								mimeType: "image/jpeg",
								width: 1200,
								height: 800,
								base64: "data:image/jpeg;base64,preview",
								averageColor: "#334455",
							},
						},
					},
				],
			}),
		).toBe(
			'<picture data-lucid-rich-text-picture=""><img data-lucid-rich-text-image="" src="/photo.jpg" alt="Photo" title="Photo" width="1200" height="800" loading="lazy" decoding="async" data-lucid-rich-text-image-placeholder="" style="background-image:url(&quot;data:image/jpeg;base64,preview&quot;);background-color:#334455;background-position:center;background-repeat:no-repeat;background-size:cover"></picture>',
		);
	});

	test("renders document nodes only when a renderer is configured", () => {
		const reference = {
			id: 7,
			collectionKey: "pages",
			route: { path: "/about", label: "About" },
			fields: {},
		};
		const document = {
			id: 1,
			collectionKey: "pages",
			version: "latest",
			route: { path: "/", label: "Home" },
			fields: {},
		} satisfies CollectionDocument;
		const refs = { documents: [reference] };
		const value = {
			type: "doc",
			content: [
				{
					type: "lucidDocument",
					attrs: {
						collectionKey: "pages",
						documentId: 7,
					},
				},
			],
		};

		expect(generateHtml(value)).toBe("");
		expect(
			generateHtml(value, {
				renderers: {
					document: ({ document }) =>
						document === null ? "unresolved" : "resolved",
				},
			}),
		).toBe("unresolved");
		expect(
			generateHtml(value, {
				document,
				refs,
				renderers: {
					document: ({ document: target }) => {
						if (
							!target?.route ||
							typeof target.route.path !== "string" ||
							typeof target.route.label !== "string"
						) {
							return "";
						}
						return `<a href="${target.route.path}">${target.route.label}</a>`;
					},
				},
			}),
		).toBe('<a href="/about">About</a>');
	});

	test("passes the source document when a document node points to itself", () => {
		const document = {
			id: 1,
			collectionKey: "pages",
			version: "latest",
			route: { path: "/", label: "Home" },
			fields: {},
		} satisfies CollectionDocument;
		let renderedDocument: unknown;

		expect(
			generateHtml(
				{
					type: "doc",
					content: [
						{
							type: "lucidDocument",
							attrs: {
								collectionKey: document.collectionKey,
								documentId: document.id,
							},
						},
					],
				},
				{
					document,
					renderers: {
						document: ({ document: target }) => {
							renderedDocument = target;
							return target ? `<span>${target.collectionKey}</span>` : "";
						},
					},
				},
			),
		).toBe("<span>pages</span>");
		expect(renderedDocument).toBe(document);
	});

	test("supports element renderers and the fallback renderer", () => {
		const Callout = Node.create({
			name: "callout",
			group: "block",
			content: "inline*",
			renderHTML: () => ["aside", { class: "callout" }, 0],
		});

		expect(
			generateHtml(
				{
					type: "doc",
					content: [
						{
							type: "heading",
							attrs: { level: 2 },
							content: [{ type: "text", text: "Heading" }],
						},
						{
							type: "paragraph",
							content: [{ type: "text", text: "Body" }],
						},
						{
							type: "callout",
							content: [{ type: "text", text: "Notice" }],
						},
					],
				},
				{
					extensions: [Callout],
					renderers: {
						h2: ({ children }) => `<h2 class="title">${children}</h2>`,
						fallback: ({ element, children, defaultHtml }) =>
							element === "h2"
								? "<h2>Fallback should not win</h2>"
								: element === "paragraph"
									? `<div class="paragraph">${children}</div>`
									: element === "callout"
										? `<section data-element="${element}">${children}</section>`
										: defaultHtml,
					},
				},
			),
		).toBe(
			'<h2 class="title">Heading</h2><div class="paragraph">Body</div><section data-element="callout">Notice</section>',
		);
	});

	test("keeps support for custom rendering extensions", () => {
		const Callout = Node.create({
			name: "callout",
			group: "block",
			content: "inline*",
			renderHTML: () => ["aside", { class: "callout" }, 0],
		});

		expect(
			generateHtml(
				{
					type: "doc",
					content: [
						{
							type: "callout",
							content: [{ type: "text", text: "Notice" }],
						},
					],
				},
				{ extensions: [Callout] },
			),
		).toBe('<aside class="callout">Notice</aside>');
	});

	test("preserves configured built-in extension markup without callbacks", () => {
		const Heading = Node.create({
			name: "heading",
			group: "block",
			content: "inline*",
			addAttributes: () => ({ level: { default: 2 } }),
			parseHTML: () => [{ tag: "h2" }],
			renderHTML: () => ["h2", { class: "prose-heading" }, 0],
		});

		expect(
			generateHtml(
				{
					type: "doc",
					content: [
						{
							type: "heading",
							attrs: { level: 2 },
							content: [{ type: "text", text: "Heading" }],
						},
					],
				},
				{ extensions: [Heading] },
			),
		).toBe('<h2 class="prose-heading">Heading</h2>');
	});
});

describe("generateSourceHtml", () => {
	test("round-trips Lucid nodes through generateJson", () => {
		const html = generateSourceHtml({
			type: "doc",
			content: [
				{ type: "paragraph", content: [{ type: "text", text: "Intro" }] },
				{
					type: "lucidMedia",
					attrs: { mediaId: 4, media: { type: "image", src: "/a.png" } },
				},
				{
					type: "lucidDocument",
					attrs: { collectionKey: "pages", documentId: 7 },
				},
				{ type: "lucidEmbeddedBrick", attrs: { ref: "brick-1" } },
			],
		});

		expect(html).not.toContain("/a.png");
		expect(generateJson(html).content).toEqual([
			{ type: "paragraph", content: [{ type: "text", text: "Intro" }] },
			{ type: "lucidMedia", attrs: { mediaId: 4, media: null } },
			{
				type: "lucidDocument",
				attrs: { collectionKey: "pages", documentId: 7, document: null },
			},
			{ type: "lucidEmbeddedBrick", attrs: { ref: "brick-1", brick: null } },
		]);
	});

	test("escapes attribute values so links round-trip exactly", () => {
		const href = 'https://example.com/?a=1&amp;b="2"&copy=<3>';
		const value = {
			type: "doc",
			content: [
				{
					type: "paragraph",
					content: [
						{
							type: "text",
							text: "a < b & c",
							marks: [{ type: "link", attrs: { href } }],
						},
					],
				},
			],
		};

		const html = generateSourceHtml(value);

		expect(html).toContain(
			'href="https://example.com/?a=1&amp;amp;b=&quot;2&quot;&amp;copy=&lt;3&gt;"',
		);
		expect(html).toContain("a &lt; b &amp; c");
		expect(generateJson(html).content?.[0]?.content?.[0]).toMatchObject({
			text: "a < b & c",
			marks: [{ type: "link", attrs: { href } }],
		});
	});

	test("keeps non-breaking spaces through a round trip", () => {
		const value = {
			type: "doc",
			content: [
				{ type: "paragraph", content: [{ type: "text", text: "10\u00a0km" }] },
			],
		};

		expect(parseSourceHtml(generateSourceHtml(value))).toEqual(value);
	});
});

describe("parseSourceHtml", () => {
	test("keeps spacing as written and treats line breaks as formatting", () => {
		const value = {
			type: "doc",
			content: [
				{
					type: "paragraph",
					content: [
						{ type: "text", text: "  Hello  world  " },
						{ type: "hardBreak" },
						{ type: "text", text: "Next" },
					],
				},
			],
		};

		expect(parseSourceHtml(generateSourceHtml(value))).toEqual(value);
		expect(
			parseSourceHtml(
				"<h2>Title</h2>\n<p>\n  Wrapped\n  text\n</p>\n<ul>\n  <li><p>One</p></li>\n</ul>",
			).content,
		).toEqual([
			{
				type: "heading",
				attrs: { level: 2 },
				content: [{ type: "text", text: "Title" }],
			},
			{ type: "paragraph", content: [{ type: "text", text: "Wrapped text" }] },
			{
				type: "bulletList",
				content: [
					{
						type: "listItem",
						content: [
							{ type: "paragraph", content: [{ type: "text", text: "One" }] },
						],
					},
				],
			},
		]);
	});
});

describe("generateJson", () => {
	test("parses unclosed and overlapping tags as browsers do", () => {
		expect(
			generateJson(
				"<p>One<p><strong>bold <em>both</strong> em</em><ul><li>x<li>y</ul><pre><code>a &amp;&nbsp;b</code></pre>",
			).content,
		).toEqual([
			{ type: "paragraph", content: [{ type: "text", text: "One" }] },
			{
				type: "paragraph",
				content: [
					{ type: "text", marks: [{ type: "bold" }], text: "bold " },
					{
						type: "text",
						marks: [{ type: "bold" }, { type: "italic" }],
						text: "both",
					},
					{ type: "text", text: " em" },
				],
			},
			{
				type: "bulletList",
				content: ["x", "y"].map((text) => ({
					type: "listItem",
					content: [{ type: "paragraph", content: [{ type: "text", text }] }],
				})),
			},
			{
				type: "codeBlock",
				attrs: { language: null },
				content: [{ type: "text", text: "a &\u00a0b" }],
			},
		]);
	});

	test("reads inline styles as browsers do, ignoring !important and case", () => {
		const marks = (style: string) =>
			generateJson(`<p><span style="${style}">Hello</span></p>`).content?.[0]
				?.content?.[0]?.marks;

		expect(marks("font-weight:700!important")).toEqual([{ type: "bold" }]);
		expect(marks("FONT-WEIGHT: BOLD !important")).toEqual([{ type: "bold" }]);
		expect(marks("font-style: ITALIC")).toEqual([{ type: "italic" }]);
		expect(marks("color: red; font-weight: 400")).toBeUndefined();
	});

	test("keeps the text of links whose URL isn't allowed, but not the URL", () => {
		const parsed = (html: string) =>
			generateJson(`<p>${html}</p>`).content?.[0]?.content?.[0];

		expect(parsed('<a href="javascript:alert(1)">Link</a>')).toEqual({
			type: "text",
			text: "Link",
		});
		expect(
			parsed(
				'<a data-lucid-link-kind="document" href="javascript:alert(1)">Link</a>',
			)?.marks?.[0]?.attrs?.href,
		).toBeNull();
	});

	test("leaves the class empty on links without one", () => {
		const [link] =
			generateJson('<p><a href="https://example.com">Link</a></p>').content?.[0]
				?.content?.[0]?.marks ?? [];

		expect(link?.attrs?.class).toBeNull();
	});
});
