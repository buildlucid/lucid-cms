import type { StandardSchemaV1 } from "./types.js";

/** Issue code supplied by the schema library, if present. */
const issueCode = (issue: StandardSchemaV1.Issue): string | undefined =>
	"code" in issue && typeof issue.code === "string" ? issue.code : undefined;

export default issueCode;
