import { copy, LucidError } from "@lucidcms/core";
import type { LucidHookDocuments } from "@lucidcms/core/types";
import { SETTINGS_COLLECTION_KEY } from "../constants.js";

/** Refuses settings with two categories sharing a key, as choices are recorded by key. */
const settingsBeforeUpsert: LucidHookDocuments<"beforeUpsert">["handler"] = ({
	data,
	meta,
}) => {
	if (meta.collectionKey !== SETTINGS_COLLECTION_KEY) return;

	const categories = data.fields?.find(({ key }) => key === "categories");
	const keys = new Set<string>();

	for (const group of categories?.groups ?? []) {
		const value = group.fields.find(({ key }) => key === "key")?.value;
		if (typeof value !== "string") continue;

		const key = value.trim();
		if (keys.has(key)) {
			const message = copy("server:plugin.cookies.category.duplicate");
			throw new LucidError({
				type: "basic",
				status: 400,
				message,
				errors: { fields: [{ key: "categories", localeCode: null, message }] },
			});
		}
		keys.add(key);
	}
};

export default settingsBeforeUpsert;
