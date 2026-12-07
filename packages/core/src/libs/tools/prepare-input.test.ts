import { expect, test } from "vitest";
import z from "zod";
import isPlainObject from "../../utils/helpers/is-plain-object.js";
import prepareToolInput from "./prepare-input.js";
import type { ToolSchema } from "./types.js";

test("drops nulls sent for optional fields and keeps nulls the schema accepts", async () => {
	const input = {
		title: "Hello",
		alt: null,
		at: null,
		bricks: [{ ref: null, key: "hero" }],
		link: { kind: "url", label: null, target: null },
	};

	const prepared = await prepareToolInput(
		{
			key: "test_tool",
			input: z.object({
				title: z.string(),
				alt: z.string().min(1).optional(),
				at: z.string().nullable(),
				bricks: z.array(
					z.object({ ref: z.string().optional(), key: z.string() }),
				),
				//* Keep nulls accepted by the matching union option.
				link: z.union([
					z.object({
						kind: z.literal("url"),
						label: z.string().nullable(),
						target: z.string().optional(),
					}),
					z.object({
						kind: z.literal("document"),
						label: z.string().optional(),
					}),
				]),
			}),
			requirements: ({ input }) => [input],
			handler: async () => ({ error: undefined, data: {} }),
			checkResult: async () => ({ type: "success", data: {} }),
		},
		input,
	);

	expect(prepared.type === "ready" && prepared.data.requirements).toStrictEqual(
		[
			{
				title: "Hello",
				at: null,
				bricks: [{ key: "hero" }],
				link: { kind: "url", label: null },
			},
		],
	);
	expect(input.alt).toBeNull();
});

test("validates with schemas from other libraries, dropping nulls they reject", async () => {
	//* Simulate a non-Zod library using only Standard Schema's message and path.
	const input: ToolSchema = {
		"~standard": {
			version: 1,
			vendor: "example",
			validate: (value) => {
				if (!isPlainObject(value)) {
					return { issues: [{ message: "Expected an object" }] };
				}
				const key =
					typeof value.title !== "string"
						? "title"
						: "alt" in value && typeof value.alt !== "string"
							? "alt"
							: undefined;
				return key
					? {
							issues: [
								{
									message: "Expected a title and an optional alt",
									path: [{ key }],
								},
							],
						}
					: { value };
			},
			jsonSchema: {
				input: () => ({ type: "object" }),
				output: () => ({ type: "object" }),
			},
		},
	};
	const prepare = (value: unknown) =>
		prepareToolInput(
			{
				key: "test_tool",
				input,
				requirements: ({ input }) => [input],
				handler: async () => ({ error: undefined, data: {} }),
				checkResult: async () => ({ type: "success", data: {} }),
			},
			value,
		);

	const ready = await prepare({ title: "Hello", alt: null });
	expect(ready.type === "ready" && ready.data.requirements).toStrictEqual([
		{ title: "Hello" },
	]);
	expect(await prepare({ title: 1 })).toStrictEqual({
		type: "invalid-input",
		message: "title: Expected a title and an optional alt",
	});
});
