/** Carries Lucid's decision to let Workers Cache keep a response to the Worker's response wrapper, which removes it. */
export const SHARED_CACHE_MARK_HEADER = "Lucid-Shared-Cache";

let mark: string | undefined;

/**
 * Creates a random mark per isolate so forwarded upstream responses cannot carry it.
 * Generates it on first use because Workers cannot generate randomness at module load.
 */
export const getSharedCacheMark = () => {
	mark ??= crypto.randomUUID();
	return mark;
};
