import LucidError from "../../../../utils/errors/lucid-error.js";
import isPlainObject from "../../../../utils/helpers/is-plain-object.js";
import { copy } from "../../../i18n/index.js";
import issuePath from "../../../standard-schema/issue-path.js";
import type { StandardSchemaV1 } from "../../../standard-schema/types.js";
import validateSchemaSync from "../../../standard-schema/validate-schema-sync.js";
import type { CustomFieldValidateResponse } from "../types.js";

const valuesEqual = (left: unknown, right: unknown): boolean => {
	if (Object.is(left, right)) return true;
	if (Array.isArray(left) && Array.isArray(right)) {
		return (
			left.length === right.length &&
			left.every((value, index) => valuesEqual(value, right[index]))
		);
	}
	if (isPlainObject(left) && isPlainObject(right)) {
		const keys = Object.keys(left);
		return (
			keys.length === Object.keys(right).length &&
			keys.every(
				(key) =>
					Object.hasOwn(right, key) && valuesEqual(left[key], right[key]),
			)
		);
	}
	return false;
};

/** Checks `validation.schema` and rejects schemas that change the field value. */
const validateFieldSchema = (
	value: unknown,
	schema: StandardSchemaV1,
	fieldKey: string,
): CustomFieldValidateResponse => {
	const result = validateSchemaSync(schema, value);
	if (!result) {
		throw new LucidError({
			message: `The validation schema for field "${fieldKey}" validates asynchronously, which field validation doesn't support. Use a schema without async checks.`,
		});
	}
	if (!result.issues) {
		if (!valuesEqual(value, result.value)) {
			throw new LucidError({
				message: `Validation for field "${fieldKey}" changed its value. Use validation constraints without transforms, coercion, defaults, or stripped properties.`,
			});
		}
		return { valid: true };
	}

	//* Use a fallback message when the schema gives no issues.
	if (result.issues.length === 0) {
		return {
			valid: false,
			message: copy("server:core.fields.validation.invalid"),
		};
	}

	const message = result.issues
		.map((issue) => {
			const path = issuePath(issue).map(String).join(".");
			return path ? `${issue.message} → at ${path}` : issue.message;
		})
		.join(" ");

	return { valid: false, message: copy.literal(message) };
};

export default validateFieldSchema;
