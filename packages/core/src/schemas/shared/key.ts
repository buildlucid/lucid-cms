import z from "zod";
import constants from "../../constants/constants.js";

/** A kebab-case key, such as a collection, brick or environment key. `label` names the key in errors. */
export const keySchema = (label: string, maxLength: number) =>
	z
		.string()
		.max(maxLength)
		.regex(constants.formats.key.pattern, {
			error: (issue) =>
				`Invalid ${label} "${issue.input}". ${constants.formats.key.hint}`,
		});
