import type { AiUsageRecord } from "@lucidcms/core/types";
import { answerGenerate, files, TEXT_MODELS } from "#harness/client";
import {
	describe,
	expect,
	type Lucid,
	requires,
	type Session,
	test,
} from "#harness/vitest";
import { TOOLKIT_SOURCE } from "#shared/config/fragments/ai";
import {
	connectLucid,
	generateRequests,
	usageSession,
} from "#shared/helpers/ai";
import { createApiKey } from "#shared/helpers/integrations";
import { mcpRpc } from "#shared/helpers/mcp";
import { getMedia, uploadMedia } from "#shared/helpers/media";

type Generated = {
	data?: Record<string, unknown>;
	error?: { status: number | null; key: string | null };
};

/** Calls `harness_generate` over MCP to exercise the toolkit as the system actor. */
const generate = async (
	lucid: Lucid,
	input: {
		kind: "text" | "object" | "image" | "alt";
		prompt?: string;
		model?: string;
		sessionId?: string;
		mediaId?: number;
	},
): Promise<Generated> => {
	const key = await createApiKey(await lucid.admin(), "site", {
		scopes: ["mcp:access"],
	});
	const called = await mcpRpc(lucid, `Bearer ${key.apiKey}`, "tools/call", {
		name: "harness_generate",
		arguments: input,
	});
	const generated = called.body?.result?.structuredContent;
	if (!generated) {
		throw new Error(
			`harness_generate answered ${called.status}: ${JSON.stringify(called.body)}`,
		);
	}
	return generated as Generated;
};

/** Lists usage records for a session. */
const usageRecords = async (
	session: Session,
	type: "custom" | "media-image" | "media-alt",
	id: string,
) =>
	(
		await session.request<{ data: AiUsageRecord[] }>({
			path: `/api/v1/ai/usage/sessions/${type}/${id}/records`,
		})
	).body.data;

describe("generating through the toolkit", () => {
	requires("feature:ai", "feature:mcp");

	test("generates text and records its usage against the source", async ({
		lucid,
	}) => {
		const connection = await connectLucid(lucid);
		const admin = await lucid.admin();
		const sessionId = crypto.randomUUID();

		const generated = await generate(lucid, {
			kind: "text",
			prompt: "Describe the lighthouse at dusk",
			model: TEXT_MODELS.large.id,
			sessionId,
		});
		expect(generated.data).toMatchObject({
			text: "Harness text: Describe the lighthouse at dusk",
			model: TEXT_MODELS.large.id,
			usage: { credits: 1 },
		});

		const sent = (
			await generateRequests(lucid, connection, "custom.generate")
		).find((request) => request.sessionId === sessionId);
		expect(sent).toMatchObject({
			actor: { type: "system" },
			request: { output: { type: "text" } },
		});
		expect(await usageSession(admin, "custom", sessionId)).toMatchObject({
			credits: 1,
			requests: { total: 1, failed: 0 },
		});
		expect(await usageRecords(admin, "custom", sessionId)).toMatchObject([
			{
				source: TOOLKIT_SOURCE,
				status: "success",
				feature: { key: "custom.generate" },
			},
		]);
	});

	test("returns a value that fits the schema, and records one that does not as failed", async ({
		lucid,
	}) => {
		const connection = await connectLucid(lucid);
		const admin = await lucid.admin();
		const sessionId = crypto.randomUUID();

		//* models write null for the optional properties strict output makes them send
		const fits = await generate(lucid, {
			kind: "object",
			prompt: answerGenerate({ title: "Lighthouses", tags: null }),
			sessionId,
		});
		expect(fits.data).toMatchObject({ object: { title: "Lighthouses" } });
		expect(fits.data?.object).not.toHaveProperty("tags");

		const sent = (
			await generateRequests(lucid, connection, "custom.generate")
		).find((request) => request.sessionId === sessionId);
		expect(sent?.request).toMatchObject({
			output: {
				type: "object",
				schema: { required: ["title", "tags"], additionalProperties: false },
			},
		});

		const tooLong = await generate(lucid, {
			kind: "object",
			prompt: answerGenerate({
				title: "A title past the schema's limit",
				tags: null,
			}),
			sessionId,
		});
		expect(tooLong.error).toMatchObject({
			status: 502,
			key: "ai_output_invalid",
		});
		//* Both generations were billed and should have usage records.
		expect(await usageSession(admin, "custom", sessionId)).toMatchObject({
			credits: 2,
			requests: { total: 2, failed: 1 },
		});
	});

	describe("with media storage", () => {
		requires("feature:mediaStorage");

		test("generates an image and saves it as library media", async ({
			lucid,
		}) => {
			await connectLucid(lucid);
			const admin = await lucid.admin();
			const sessionId = crypto.randomUUID();

			const generated = await generate(lucid, {
				kind: "image",
				prompt: "A red square",
				sessionId,
			});
			expect(generated.data).toMatchObject({
				id: expect.any(Number),
				usage: { credits: 1 },
			});

			const media = await getMedia(admin, Number(generated.data?.id));
			expect(media).toMatchObject({
				type: "image",
				origin: "ai_generated",
				ownership: { type: "library" },
			});
			expect(await usageRecords(admin, "media-image", sessionId)).toMatchObject(
				[{ source: TOOLKIT_SOURCE, status: "success" }],
			);
		});

		describe("and an image processor", () => {
			//* Lucid takes WebP, which the image is resized to on the server
			requires("plugin:sharp");

			test("writes alt text for a stored image", async ({ lucid }) => {
				await connectLucid(lucid);
				const admin = await lucid.admin();
				const sessionId = crypto.randomUUID();
				const mediaId = await uploadMedia(admin, {
					title: "Harbour at dusk",
					file: files.png(),
				});

				const generated = await generate(lucid, {
					kind: "alt",
					mediaId,
					sessionId,
				});
				//* one for each locale, or one without a locale on a CMS that has none
				const alt = generated.data?.alt as { value: string }[];
				expect(alt.length).toBeGreaterThan(0);
				for (const { value } of alt) {
					expect(value).toContain("Alt text for Harbour at dusk");
				}
				expect(await usageRecords(admin, "media-alt", sessionId)).toMatchObject(
					[{ source: TOOLKIT_SOURCE, status: "success" }],
				);
				expect(JSON.stringify(await getMedia(admin, mediaId))).not.toContain(
					"Alt text for",
				);
			});
		});
	});
});
