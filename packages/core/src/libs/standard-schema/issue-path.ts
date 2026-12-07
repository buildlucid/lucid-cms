import type { StandardSchemaV1 } from "./types.js";

/** Unwraps `{ key }` segments into plain path keys. */
const issuePath = (issue: StandardSchemaV1.Issue): PropertyKey[] =>
	(issue.path ?? []).map((segment) =>
		typeof segment === "object" ? segment.key : segment,
	);

export default issuePath;
