import { expect, test } from "vitest";
import { copy } from "../../../i18n/index.js";
import defineBrick from "../../define-brick.js";
import field from "../fields/field.js";
import BrickConfigSchema from "./schema.js";

test("brick config passes schema validation", async () => {
	const brick = defineBrick({
		key: "block",
		details: {
			label: copy("admin:tests.bricks.block.name", {
				defaultMessage: "Block",
			}),
			description: copy("admin:tests.bricks.block.summary", {
				defaultMessage: "This is an example block",
			}),
		},
		thumbnail: "https://placehold.co/600x400",
		fields: [field.text("text_test"), field.textarea("textarea_test")],
	});

	const res = await BrickConfigSchema.safeParseAsync(brick.config);
	expect(res.success).toBe(true);
});

test("brick keys use kebab-case and can't take reserved table parts", async () => {
	const parse = (key: string) => BrickConfigSchema.safeParseAsync({ key });

	await expect(parse("nav-item")).resolves.toMatchObject({ success: true });
	await expect(parse("a".repeat(32))).resolves.toMatchObject({
		success: true,
	});
	for (const key of ["navItem", "nav_item", "a".repeat(33), "ver", "fld"]) {
		await expect(parse(key)).resolves.toMatchObject({ success: false });
	}
});
