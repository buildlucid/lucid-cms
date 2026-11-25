import { z } from "@lucidcms/core";
import { expect, test } from "vitest";
import defineFormFieldType from "../../define-form-field-type.js";
import builtInFieldTypes from "../../field-types/index.js";
import resolveField from "./resolve-field.js";

const builtIn = (key: string) => {
	const type = builtInFieldTypes.find((fieldType) => fieldType.key === key);
	if (!type) throw new Error(`No built-in field type ${key}`);
	return type;
};

test("reads what each control uses from its settings, so websites never read settings themselves", () => {
	const select = resolveField(builtIn("select"), {
		name: "plan",
		settings: { options: [{ label: "Free", value: "free" }, { value: "" }] },
	});
	const upload = resolveField(builtIn("upload"), {
		name: "cv",
		settings: { accept: "PDF, .txt", maxFiles: 0, maxSizeMb: 2 },
	});
	const number = resolveField(builtIn("number"), {
		name: "seats",
		settings: { min: 1, max: "10" },
	});

	expect(select).toMatchObject({
		control: "select",
		options: [{ label: "Free", value: "free" }],
	});
	expect(upload).toMatchObject({
		control: "file",
		accept: ["pdf", "txt"],
		maxFiles: 1,
		maxBytes: 2 * 1024 * 1024,
	});
	expect(number).toMatchObject({ min: 1, max: null, step: null });
});

test("leaves other controls free to use those setting names their own way", () => {
	const rating = defineFormFieldType({
		key: "rating",
		label: "Rating",
		control: "text",
		schema: () => z.string(),
	});

	expect(
		resolveField(rating, { name: "stars", settings: { options: [1, 2, 3] } }),
	).not.toHaveProperty("options");
});
