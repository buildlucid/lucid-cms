import { copy, LucidError } from "@lucidcms/core";
import type { LucidHookDocuments } from "@lucidcms/core/types";
import {
	brickFields,
	FIELD_BRICK_PREFIX,
	FORMS_COLLECTION_KEY,
	formFields,
} from "../../constants.js";
import checkFieldSettings from "../forms/check-field-settings.js";
import checkKeyUniqueness from "../forms/check-key-uniqueness.js";
import type { FormsPluginOptionsInternal } from "../parse-plugin-options.js";

/**
 * Validates form keys, field keys and settings before saving. File fields require submission
 * storage.
 */
const formBeforeUpsertHandler =
	(
		options: FormsPluginOptionsInternal,
	): LucidHookDocuments<"beforeUpsert">["handler"] =>
	async ({ context, data, meta }) => {
		if (meta.collectionKey !== FORMS_COLLECTION_KEY) return;

		const fieldValue = (key: string): unknown =>
			data.fields?.find((item) => item.key === key)?.value;

		const key = fieldValue(formFields.key);
		if (typeof key === "string" && key.trim() !== "") {
			if (options.forms.some((form) => form.key === key.trim())) {
				const message = copy("server:plugin.forms.key.defined.in.code");
				throw new LucidError({
					type: "basic",
					status: 400,
					message,
					errors: {
						fields: [{ key: formFields.key, localeCode: null, message }],
					},
				});
			}

			const uniqueRes = await checkKeyUniqueness(context, {
				key: key.trim(),
				versionType: data.versionType,
				documentId: data.documentId,
				tables: meta.collectionTableNames,
			});
			if (uniqueRes.error) throw new LucidError(uniqueRes.error);
		}

		const fieldKeys = new Set<string>();
		const bricks = (data.bricks ?? []).filter(
			(brick) =>
				brick.type === "builder" && brick.key.startsWith(FIELD_BRICK_PREFIX),
		);
		for (const brick of bricks) {
			const fieldKey = brick.fields?.find(
				(item) => item.key === brickFields.key,
			)?.value;
			if (typeof fieldKey !== "string" || fieldKey.trim() === "") continue;

			if (fieldKeys.has(fieldKey.trim())) {
				const message = copy("server:plugin.forms.field.key.duplicate", {
					data: { key: fieldKey.trim() },
				});
				throw new LucidError({
					type: "basic",
					status: 400,
					message,
					errors: {
						bricks: [
							{
								ref: brick.ref,
								key: brick.key,
								order: brick.order,
								fields: [{ key: brickFields.key, localeCode: null, message }],
							},
						],
					},
				});
			}
			fieldKeys.add(fieldKey.trim());
		}

		for (const brick of bricks) {
			const type = options.fieldTypes.get(
				brick.key.slice(FIELD_BRICK_PREFIX.length),
			);
			if (!type) continue;

			const setting = (key: string) =>
				brick.fields?.find((item) => item.key === key);
			const invalid = checkFieldSettings(type.control, {
				min: setting("min")?.value,
				max: setting("max")?.value,
				options: setting("options")?.groups?.map((group) => ({
					value: group.fields.find((item) => item.key === "value")?.value,
				})),
			});
			if (invalid === null) continue;

			const message = copy(`server:plugin.forms.settings.${invalid}.invalid`);
			throw new LucidError({
				type: "basic",
				status: 400,
				message,
				errors: {
					bricks: [
						{
							ref: brick.ref,
							key: brick.key,
							order: brick.order,
							fields: [{ key: invalid, localeCode: null, message }],
						},
					],
				},
			});
		}

		const takesFiles = bricks.some(
			(brick) =>
				options.fieldTypes.get(brick.key.slice(FIELD_BRICK_PREFIX.length))
					?.control === "file",
		);
		if (takesFiles && fieldValue(formFields.store) === false) {
			const message = copy("server:plugin.forms.files.need.storage");
			throw new LucidError({
				type: "basic",
				status: 400,
				message,
				errors: {
					fields: [{ key: formFields.store, localeCode: null, message }],
				},
			});
		}
	};

export default formBeforeUpsertHandler;
