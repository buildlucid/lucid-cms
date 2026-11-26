export interface QueryHook<T> {
	queryParams: T;
	key?: () => unknown;
	enabled?: () => boolean;
	refetchOnWindowFocus?: boolean;
	/** How long the data stays fresh, such as `constants.configStaleTime` for config-derived data. */
	staleTime?: number;
}

export type ReadonlyData<T> = T extends object
	? { readonly [Key in keyof T]: ReadonlyData<T[Key]> }
	: T;
