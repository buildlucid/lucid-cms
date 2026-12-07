/** Every use of the given keywords anywhere in a JSON Schema, including inside literal values. */
const findSchemaKeywords = (
	value: unknown,
	keywords: ReadonlySet<string>,
): Array<[keyword: string, value: unknown]> => {
	if (Array.isArray(value)) {
		return value.flatMap((item) => findSchemaKeywords(item, keywords));
	}
	if (typeof value !== "object" || value === null) return [];

	return Object.entries(value).flatMap(([key, child]) => [
		...(keywords.has(key) ? [[key, child] as [string, unknown]] : []),
		...findSchemaKeywords(child, keywords),
	]);
};

export default findSchemaKeywords;
