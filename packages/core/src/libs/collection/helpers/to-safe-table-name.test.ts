import { describe, expect, test } from "vitest";
import toSafeTableName from "./to-safe-table-name.js";

describe("toSafeTableName", () => {
	test("returns original name when under limit", () => {
		const raw = "lucid_document__page__banner__rep__items";
		const res = toSafeTableName(raw, 63);

		expect(res.name).toBe(raw);
		expect(res.rawName).toBe(raw);
	});

	test("hashes only the tail after the stable prefix when over limit", () => {
		const raw =
			"lucid_document__page__banner__rep__items__nested_items__deep_nested__deeply_nested_items";
		const res = toSafeTableName(raw, 63);

		expect(res.rawName).toBe(raw);
		expect(res.name.startsWith("lucid_document__page__banner__rep_")).toBe(
			true,
		);
		expect(res.name).toMatch(/^lucid_document__page__banner__rep_[0-9a-f]{8}$/);
	});

	test("preserves separator section for other relation table types", () => {
		const mediaRaw =
			"lucid_document__page__banner__med__hero_image__extremely_long_media_reference_key";
		const userRaw =
			"lucid_document__page__banner__usr__author__very_long_user_reference_key";
		const documentRaw =
			"lucid_document__page__banner__rel__related_post__very_long_document_reference_key";

		const media = toSafeTableName(mediaRaw, 63);
		const user = toSafeTableName(userRaw, 63);
		const document = toSafeTableName(documentRaw, 63);

		expect(media.name).toMatch(
			/^lucid_document__page__banner__med_[0-9a-f]{8}$/,
		);
		expect(user.name).toMatch(
			/^lucid_document__page__banner__usr_[0-9a-f]{8}$/,
		);
		expect(document.name).toMatch(
			/^lucid_document__page__banner__rel_[0-9a-f]{8}$/,
		);
	});

	test("keeps brick tables with the longest keys to three sections within the limit", () => {
		const raw = `lucid_document__${"a".repeat(32)}__${"b".repeat(32)}`;
		const res = toSafeTableName(raw, 63);

		expect(res.name).toMatch(
			new RegExp(`^lucid_document__${"a".repeat(32)}__bbbb_[0-9a-f]{8}$`),
		);
		expect(res.name.split("__")).toHaveLength(3);
		expect(res.rawName).toBe(raw);
	});

	test("truncates custom field tables when the stable sections exceed the limit", () => {
		const raw = `lucid_document__${"a".repeat(32)}__fld__rep__items`;
		const res = toSafeTableName(raw, 63);

		expect(res.name).toMatch(
			new RegExp(`^lucid_document__${"a".repeat(32)}__fld_[0-9a-f]{8}$`),
		);
		expect(Buffer.byteLength(res.name, "utf8")).toBeLessThanOrEqual(63);
	});

	test("truncates generated index names when stable sections exceed the limit", () => {
		const raw = `idx_lucid_document__${"a".repeat(60)}__fld___title`;
		const res = toSafeTableName(raw, 63);

		expect(res.name).not.toBe(raw);
		expect(res.name).toMatch(/^idx_lucid_document__a+_[0-9a-f]{8}$/);
		expect(Buffer.byteLength(res.name, "utf8")).toBeLessThanOrEqual(63);
		expect(res.rawName).toBe(raw);
	});

	test("floors provided limit to minimum supported table-name limit", () => {
		const raw =
			"lucid_document__page__banner__rep__items__nested_items__deep_nested__deeply_nested_items";
		const withLowLimit = toSafeTableName(raw, 10);
		const withFloorLimit = toSafeTableName(raw, 63);

		expect(withLowLimit).toEqual(withFloorLimit);
		expect(withLowLimit.name).toMatch(
			/^lucid_document__page__banner__rep_[0-9a-f]{8}$/,
		);
	});
});
