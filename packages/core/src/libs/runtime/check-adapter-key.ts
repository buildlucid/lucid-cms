import constants from "../../constants/constants.js";
import { LucidError } from "../../utils/errors/index.js";

/**
 * Throws when a configured adapter's key isn't lowercase kebab-case. Keys are stored with records,
 * such as a file's storage adapter, so they follow the same format as other keys.
 */
const checkAdapterKey = (kind: string, key: string) => {
	if (constants.formats.key.pattern.test(key)) return;

	throw new LucidError({
		message: `Invalid ${kind} adapter key "${key}". ${constants.formats.key.hint}`,
	});
};

export default checkAdapterKey;
