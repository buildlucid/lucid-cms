import escapeHtml from "./escape-html.js";

/** HTML attributes by name. False, null and undefined ones are left out, and true is written as a bare name. */
export type HtmlAttributes = Record<
	string,
	string | number | boolean | null | undefined
>;

/** Writes attributes, each after a space, escaping their values. */
const writeAttributes = (attributes: HtmlAttributes): string =>
	Object.entries(attributes)
		.flatMap(([name, value]) => {
			if (value === false || value === null || value === undefined) return [];
			return value === true
				? [` ${name}`]
				: [` ${name}="${escapeHtml(String(value))}"`];
		})
		.join("");

export default writeAttributes;
