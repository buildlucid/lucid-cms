import { type Accessor, createMemo, untrack } from "solid-js";

/** Exposes the initial source fields as memoised getters and preserves fields supplied by `own`. */
export const memoFields = <T extends object>(
	source: Accessor<T>,
	own: Partial<T> = {},
): T => {
	const fields = { ...own } as T;
	for (const key of Object.keys(untrack(source))) {
		if (key in own) continue;
		const field = createMemo(() => source()[key as keyof T]);
		Object.defineProperty(fields, key, { enumerable: true, get: field });
	}
	return fields;
};
