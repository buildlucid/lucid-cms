import { expect, test } from "vitest";
import CustomFieldSchema from "./schema.js";

test("field keys use letters, numbers and single underscores and fit a column name", async () => {
	const parse = (key: string) =>
		CustomFieldSchema.safeParseAsync({ type: "text", key });

	for (const key of ["heroImage", "hero_image", "h1", "a".repeat(62)]) {
		await expect(parse(key)).resolves.toMatchObject({ success: true });
	}
	for (const key of [
		"hero-image",
		"hero__image",
		"_hero",
		"hero_",
		"2col",
		"a".repeat(63),
	]) {
		await expect(parse(key)).resolves.toMatchObject({ success: false });
	}
});
