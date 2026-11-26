import { OpenAPIV3, type OpenAPIV3_1 } from "openapi-types";
import tagGroups from "./tags.js";

/**
 * Removes parameters absent from a route path and drops unused tags.
 * Groups plugin tags for the docs sidebar.
 */
const tidyDocument = (document: OpenAPIV3_1.Document) => {
	const used = new Set<string>();

	for (const [path, item] of Object.entries(document.paths ?? {})) {
		const pathParameters = new Set(
			Array.from(path.matchAll(/\{([^}]+)\}/g), ([, name]) => name),
		);
		for (const method of Object.values(OpenAPIV3.HttpMethods)) {
			const operation = item?.[method];
			if (!operation) continue;

			for (const tag of operation.tags ?? []) used.add(tag);
			operation.parameters = operation.parameters?.filter(
				(parameter) =>
					"$ref" in parameter ||
					parameter.in !== "path" ||
					pathParameters.has(parameter.name),
			);
		}
	}

	const coreTags = tagGroups.flatMap((group) => group.tags);
	const listed = new Set(coreTags.map((tag) => tag.name));
	const pluginTags = [...used].filter((name) => !listed.has(name)).sort();

	return {
		...document,
		tags: [
			...coreTags.filter((tag) => used.has(tag.name)),
			...pluginTags.map((name) => ({ name })),
		],
		"x-tagGroups": [
			...tagGroups.map((group) => ({
				name: group.name,
				tags: group.tags
					.map((tag) => tag.name)
					.filter((name) => used.has(name)),
			})),
			{ name: "Plugins", tags: pluginTags },
		].filter((group) => group.tags.length > 0),
	};
};

export default tidyDocument;
