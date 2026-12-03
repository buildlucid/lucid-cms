import { setTimeout } from "node:timers/promises";
import type { MediaGenerateCompletionResponse } from "@lucidcms/types";
import { copy } from "../../../libs/i18n/index.js";
import type { LucidActor } from "../../../types/hono.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import mediaCompletion from "../features/media-completion.js";
import settlesMediaGeneration from "./settles-media-generation.js";

const POLL_MS = 5_000;
const MAX_FAILED_POLLS = 3;

/**
 * Polls until media generation settles. An abort cancels the current poll and returns 504. Ends after
 * three consecutive retryable errors.
 */
const waitForMediaCompletion: ServiceFn<
	[{ requestId: string; user: LucidActor; signal: AbortSignal }],
	MediaGenerateCompletionResponse
> = async (context, props) => {
	let failedPolls = 0;

	while (!props.signal.aborted) {
		const polled = await mediaCompletion(context, props);
		if (polled.error) {
			if (props.signal.aborted) break;

			const status = polled.error.status ?? 500;
			failedPolls += 1;
			if (
				settlesMediaGeneration(polled.error) ||
				(status < 500 && status !== 429) ||
				failedPolls === MAX_FAILED_POLLS
			) {
				return polled;
			}
		} else if ("output" in polled.data) {
			return { error: undefined, data: polled.data };
		} else {
			failedPolls = 0;
		}

		await setTimeout(POLL_MS, undefined, { signal: props.signal }).catch(
			() => undefined,
		);
	}

	return {
		error: {
			type: "basic",
			status: 504,
			message: copy("server:core.ai.remote.request.timeout"),
		},
		data: undefined,
	};
};

export default waitForMediaCompletion;
