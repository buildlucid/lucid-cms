/** JSON Schema keywords that point at another schema. */
const referenceKeywords: ReadonlySet<string> = new Set([
	"$ref",
	"$dynamicRef",
	"$recursiveRef",
]);

export default referenceKeywords;
