import { describe, expect, test } from "vitest";
import { normalizeEmailRecipients } from "./recipients";

describe("normalizeEmailRecipients", () => {
	test("accepts one recipient or a list, as bare or named addresses", () => {
		expect(normalizeEmailRecipients(" ada@example.com ").data).toEqual([
			{ email: "ada@example.com" },
		]);
		expect(
			normalizeEmailRecipients([
				"ada@example.com",
				{ email: "grace@example.com", name: "Grace" },
			]).data,
		).toEqual([
			{ email: "ada@example.com" },
			{ email: "grace@example.com", name: "Grace" },
		]);
	});

	test("requires a recipient unless the line is optional", () => {
		expect(normalizeEmailRecipients(undefined).error?.type).toBe("validation");
		expect(normalizeEmailRecipients([]).error?.type).toBe("validation");
		expect(
			normalizeEmailRecipients(undefined, { optional: true }).data,
		).toEqual([]);
	});

	test("rejects invalid addresses and lines over 50 recipients", () => {
		expect(normalizeEmailRecipients("Ada <ada@example.com>").error?.type).toBe(
			"validation",
		);
		expect(
			normalizeEmailRecipients(
				Array.from({ length: 51 }, (_, index) => `user${index}@example.com`),
			).error?.type,
		).toBe("validation");
	});
});
