import { keyPattern } from "../constants.js";

/**
 * Requires a leading letter followed by letters, digits, hyphens or underscores. Rejects inherited
 * object property names such as `constructor` to keep answer lookup safe.
 */
const isFieldKey = (key: string): boolean =>
	keyPattern.test(key) && !(key in Object.prototype);

export default isFieldKey;
