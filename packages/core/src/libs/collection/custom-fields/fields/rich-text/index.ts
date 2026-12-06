import {
	extractEmbeddedBrickRefs,
	mapRichTextReferences,
	type RichTextJson,
	removeRichTextEmbeddedBricks,
} from "@lucidcms/richtext";
import {
	generateSourceHtml,
	generateText,
	parseSourceHtml,
} from "@lucidcms/richtext/server";
import isPlainObject from "../../../../../utils/helpers/is-plain-object.js";
import { createValueFieldTypeGenerator } from "../../../type-gen/custom-field.js";
import type { FieldRefMapper, FieldTranslation } from "../../types.js";
import { richTextFieldConfig } from "./config.js";
import RichTextCustomField from "./custom-field.js";
import restrictRichTextValidationData from "./restrict-validation-data.js";
import validateRichTextInputData from "./validate-input.js";

export default {
	config: richTextFieldConfig,
	class: RichTextCustomField,
	validateInput: validateRichTextInputData,
	restrictValidationData: restrictRichTextValidationData,
	contentTypeGen: createValueFieldTypeGenerator("RichTextFieldValue | null"),
	extractEmbeddedBrickRefs: (value: unknown) =>
		extractEmbeddedBrickRefs(value as RichTextJson | null),
	//* tools read and write HTML, which models write more reliably than editor JSON
	formatToolValue: (value: unknown) =>
		isPlainObject(value) ? generateSourceHtml(value as RichTextJson) : value,
	parseToolValue: (value: unknown) =>
		typeof value === "string" ? parseSourceHtml(value) : value,
	mapRefs: (value: unknown, map: FieldRefMapper) =>
		isPlainObject(value)
			? mapRichTextReferences(value as RichTextJson, map)
			: value,
	removeEmbeddedBrickRefs: (value: unknown, refs: ReadonlySet<string>) =>
		isPlainObject(value)
			? removeRichTextEmbeddedBricks(value as RichTextJson, refs)
			: value,
	//* translated as source HTML so marks, links and embedded content keep their attributes
	translation: {
		read: (value) =>
			isPlainObject(value) && generateText(value as RichTextJson).trim() !== ""
				? { format: "html", text: generateSourceHtml(value as RichTextJson) }
				: null,
		write: (text) => parseSourceHtml(text),
	} satisfies FieldTranslation,
};
