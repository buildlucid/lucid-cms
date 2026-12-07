import issuePath from "./issue-path.js";
import type { StandardSchemaV1 } from "./types.js";

/** Formats issues on one line, with a generic message for an empty list. */
const describeIssues = (issues: readonly StandardSchemaV1.Issue[]) =>
	issues.length === 0
		? "input: Invalid input"
		: issues
				.map(
					(issue) =>
						`${issuePath(issue).map(String).join(".") || "input"}: ${issue.message}`,
				)
				.join("; ");

export default describeIssues;
