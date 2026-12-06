import { translate } from "../../i18n/index.js";

/** Rejects case-insensitive field key collisions because keys name database columns and tables. */
const checkDuplicateFieldKeys = (
	type: "brick" | "collection",
	typeKey: string,
	fieldsKeys: string[],
) => {
	const duplicateKeys = Array.from(
		Map.groupBy(fieldsKeys, (key) => key.toLowerCase()).values(),
	)
		.filter((keys) => keys.length > 1)
		.flat();

	if (duplicateKeys.length > 0) {
		throw new Error(
			translate("server:core.collections.fields.duplicates", {
				data: {
					type: type,
					keys: duplicateKeys.join(", "),
					typeKey: typeKey,
				},
			}),
		);
	}
};

export default checkDuplicateFieldKeys;
