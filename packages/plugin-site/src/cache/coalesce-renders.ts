import { STORED_RENDER_TIMEOUT_MS } from "../constants.js";
import type { StoredPage } from "./read-stored-page.js";

const inFlight = new Map<
	string,
	{ startedAt: number; page: Promise<StoredPage> }
>();

/**
 * Shares one render per cache key across requests. Aborts and rejects it after
 * `STORED_RENDER_TIMEOUT_MS`.
 */
const coalesceRenders = (
	key: string,
	render: (signal: AbortSignal) => Promise<StoredPage>,
): Promise<StoredPage> => {
	const existing = inFlight.get(key);
	if (existing && Date.now() - existing.startedAt < STORED_RENDER_TIMEOUT_MS) {
		return existing.page;
	}

	// Workers may stop a disconnected request before its timer fires.
	for (const [runningKey, running] of inFlight) {
		if (Date.now() - running.startedAt >= STORED_RENDER_TIMEOUT_MS) {
			inFlight.delete(runningKey);
		}
	}

	const controller = new AbortController();
	const timer = setTimeout(() => {
		controller.abort(
			new Error(
				`The stored page took longer than ${STORED_RENDER_TIMEOUT_MS / 1000} seconds to render`,
			),
		);
	}, STORED_RENDER_TIMEOUT_MS);
	const timedOut = new Promise<never>((_, reject) => {
		controller.signal.addEventListener(
			"abort",
			() => reject(controller.signal.reason),
			{ once: true },
		);
	});

	const page = Promise.race([render(controller.signal), timedOut]).finally(
		() => {
			clearTimeout(timer);
			if (inFlight.get(key) === entry) inFlight.delete(key);
		},
	);
	const entry = { startedAt: Date.now(), page };
	inFlight.set(key, entry);
	return page;
};

export default coalesceRenders;
