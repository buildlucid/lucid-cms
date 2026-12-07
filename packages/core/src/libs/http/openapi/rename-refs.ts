/** Rewrites `$ref` values found in `refs`, leaving property names and literal values alone. */
const renameRefs = <T>(value: T, refs: Map<string, string>): T => {
	if (Array.isArray(value)) {
		return value.map((item) => renameRefs(item, refs)) as T;
	}
	if (typeof value !== "object" || value === null) return value;

	return Object.fromEntries(
		Object.entries(value).map(([key, child]) => [
			key,
			key === "$ref" && typeof child === "string"
				? (refs.get(child) ?? child)
				: renameRefs(child, refs),
		]),
	) as T;
};

export default renameRefs;
