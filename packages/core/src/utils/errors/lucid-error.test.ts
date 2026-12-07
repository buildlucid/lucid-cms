import { expect, test } from "vitest";
import { copy } from "../../libs/i18n/copy.js";
import LucidError from "./lucid-error.js";

test("recognizes an error thrown by another copy of the class", async () => {
	//* the query string makes this a second evaluation of the module, as a duplicate install would be
	const { default: OtherLucidError } = (await import(
		// @ts-expect-error -- TypeScript does not resolve the query string
		"./lucid-error.js?copy"
	)) as { default: typeof LucidError };
	const thrown = new OtherLucidError({ status: 404, message: "Not found" });

	expect(OtherLucidError).not.toBe(LucidError);
	expect(thrown instanceof LucidError).toBe(true);
	expect(new Error("Not found") instanceof LucidError).toBe(false);
});

test("nests issues from any schema library into field errors, keeping codes they give", () => {
	const zodIssue = {
		message: "Required",
		path: ["slug"],
		code: "invalid_type",
	};
	const thrown = new LucidError({
		issues: [
			{ message: "Too short", path: [{ key: "items" }, 0, "title"] },
			zodIssue,
		],
	});

	expect(thrown.error.errors).toStrictEqual({
		items: {
			children: [{ title: { message: copy.literal("Too short") } }],
		},
		slug: { code: "invalid_type", message: copy.literal("Required") },
	});
});

test("keeps each field's code with the message it shows", () => {
	const coded = { message: "Too short", path: ["title"], code: "too_small" };
	const thrown = new LucidError({
		issues: [coded, { message: "Title is reserved", path: ["title"] }],
	});

	expect(thrown.error.errors).toStrictEqual({
		title: { message: copy.literal("Title is reserved") },
	});
});
