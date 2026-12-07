import type { StandardSchemaV1 } from "@lucidcms/core/types";
import type z from "zod";

/** Shorter names for what a length, count or size limit applies to. */
const limits = {
	too_big: { string: "too_long", array: "too_many", set: "too_many" },
	too_small: { string: "too_short", array: "too_few", set: "too_few" },
} as const;

/** Zod issues retain their string `code` through Standard Schema. */
const isZodIssue = (
	issue: StandardSchemaV1.Issue | undefined,
): issue is z.core.$ZodIssue =>
	issue !== undefined && "code" in issue && typeof issue.code === "string";

/**
 * Maps Zod issues to submission error codes. Refinements can supply `params.code`. Other libraries
 * fall back to `invalid`.
 */
const issueCode = (issue: StandardSchemaV1.Issue | undefined): string => {
	if (!isZodIssue(issue)) return "invalid";

	switch (issue.code) {
		case "too_big":
		case "too_small": {
			const sized: Record<string, string> = limits[issue.code];
			return (
				sized[issue.origin] ??
				(issue.code === "too_big" ? "too_large" : "too_small")
			);
		}
		case "invalid_format":
			return "format";
		case "invalid_value":
			return "not_an_option";
		case "not_multiple_of":
			return "step";
		case "custom":
			return typeof issue.params?.code === "string"
				? issue.params.code
				: "invalid";
		default:
			return "invalid";
	}
};

export default issueCode;
