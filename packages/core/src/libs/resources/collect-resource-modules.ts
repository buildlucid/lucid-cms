import path from "node:path";
import type z from "zod";
import { LucidError } from "../../utils/errors/index.js";

/**
 * Loads resource definitions from inline entries and default exports. Uses file stems as keys for
 * imported resources.
 */
const collectResourceModules = <Value>(props: {
	/** The resource's name in messages, such as `seed`. */
	label: string;
	/** The helper that creates a value, named when a file's default export isn't one. */
	helper: string;
	schema: z.ZodType<Value>;
	/** Throws for a key the resource doesn't accept. */
	validateKey: (key: string, origin: string) => void;
	modules: Array<{ path: string; module: { default?: unknown } }>;
	definitions: Array<{ key: string; value: Value }>;
}): Record<string, Value> => {
	const values: Record<string, Value> = {};
	const origins: Record<string, string> = {};

	const add = (key: string, value: Value, origin: string) => {
		if (origins[key]) {
			throw new LucidError({
				message: `Duplicate ${props.label} key "${key}". Keys must be unique across all ${props.label} sources.`,
				data: { origins: [origins[key], origin] },
			});
		}

		values[key] = value;
		origins[key] = origin;
	};

	for (const { path: filePath, module } of props.modules) {
		if (!("default" in module)) continue;

		const fileName = path.basename(filePath);
		const key = fileName.slice(
			0,
			fileName.length - path.extname(fileName).length,
		);
		props.validateKey(key, filePath);

		const parsed = props.schema.safeParse(module.default);
		if (!parsed.success) {
			throw new LucidError({
				message: `Invalid ${props.label} file "${fileName}". It must default export a ${props.label} created with the "${props.helper}" helper.`,
				data: { filePath },
			});
		}

		add(key, parsed.data, filePath);
	}

	for (const definition of props.definitions) {
		const origin = `inline source "${definition.key}"`;
		props.validateKey(definition.key, origin);
		add(definition.key, definition.value, origin);
	}

	return values;
};

export default collectResourceModules;
