import isPlainObject from "./is-plain-object.js";

type MergeObject = Record<PropertyKey, unknown>;

type DeepMergeOptions = {
	/** Appends source arrays to target arrays instead of replacing them. */
	combineArrays?: boolean;
};

const mergeValue = (
	targetValue: unknown,
	sourceValue: unknown,
	options?: DeepMergeOptions,
): unknown => {
	if (sourceValue === undefined) {
		return targetValue;
	}

	if (Array.isArray(sourceValue)) {
		const items = sourceValue.map((item) => mergeValue(undefined, item));
		return options?.combineArrays && Array.isArray(targetValue)
			? [...targetValue, ...items]
			: items;
	}

	if (isPlainObject(sourceValue)) {
		const targetObject = isPlainObject(targetValue) ? targetValue : {};
		return deepMerge(targetObject, sourceValue, options);
	}

	return sourceValue;
};

/**
 * Merges plain objects recursively. Arrays replace existing values unless `combineArrays` appends
 * them. Other values stay by reference.
 */
const deepMerge = <Target extends object, Source extends object>(
	target: Target,
	source: Source,
	options?: DeepMergeOptions,
) => {
	const targetObject = target as MergeObject;
	const sourceObject = source as MergeObject;

	for (const key of Reflect.ownKeys(source)) {
		const sourceValue = sourceObject[key];
		targetObject[key] = mergeValue(targetObject[key], sourceValue, options);
	}

	return target as Target & Source;
};

export default deepMerge;
