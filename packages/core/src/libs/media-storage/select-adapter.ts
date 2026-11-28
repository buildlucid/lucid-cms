import type { MediaType } from "../../types/response.js";
import type { MediaStorageAdapterInstance } from "./types.js";

/**
 * Picks the adapter a new file of this type goes to: the first that lists the type, or else the
 * first that stores every type. Returns undefined when no adapter takes the type.
 */
const selectMediaStorageAdapter = <
	Adapter extends Pick<MediaStorageAdapterInstance, "types">,
>(
	adapters: Adapter[],
	type: MediaType,
) =>
	adapters.find((adapter) => adapter.types?.includes(type)) ??
	adapters.find((adapter) => adapter.types === undefined);

export default selectMediaStorageAdapter;
