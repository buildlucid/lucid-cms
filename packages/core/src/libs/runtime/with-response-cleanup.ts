/**
 * Releases resources when the response stream ends or the request aborts. On Cloudflare,
 * `waitUntil` keeps cleanup alive after the response.
 */
const withResponseCleanup = async (
	response: Response,
	cleanup: () => void | Promise<void>,
	options: {
		waitUntil?: (promise: Promise<unknown>) => void;
		/** Handles disconnects even if the server stops reading without cancelling the body. */
		signal?: AbortSignal;
	} = {},
): Promise<Response> => {
	if (!response.body) {
		await cleanup();
		return response;
	}

	const { signal } = options;
	const reader = response.body.getReader();
	let cleaning: Promise<void> | undefined;
	const runCleanup = () => {
		if (!cleaning) {
			signal?.removeEventListener("abort", cancelOnAbort);
			cleaning = (async () => cleanup())();
			options.waitUntil?.(cleaning);
		}
		return cleaning;
	};
	const cancel = async (reason: unknown) => {
		//* Cancelling a tee can wait for its other branch, so start cleanup immediately.
		reader.cancel(reason).catch(() => {});
		await runCleanup();
	};
	const cancelOnAbort = () => {
		cancel(signal?.reason).catch(() => {});
	};

	if (signal?.aborted) cancelOnAbort();
	else signal?.addEventListener("abort", cancelOnAbort, { once: true });

	const body = new ReadableStream<Uint8Array>({
		async pull(controller) {
			try {
				const result = await reader.read();
				if (result.done) {
					controller.close();
					await runCleanup();
					return;
				}
				controller.enqueue(result.value);
			} catch (error) {
				controller.error(error);
				await runCleanup();
			}
		},
		cancel,
	});

	const wrapped = new Response(body, {
		status: response.status,
		statusText: response.statusText,
		headers: response.headers,
	});
	for (const key of Object.getOwnPropertyNames(response)) {
		const descriptor = Object.getOwnPropertyDescriptor(response, key);
		if (descriptor) Object.defineProperty(wrapped, key, descriptor);
	}
	for (const key of ["redirected", "type", "url"] as const) {
		if (Object.hasOwn(wrapped, key)) continue;
		Object.defineProperty(wrapped, key, {
			configurable: true,
			value: response[key],
		});
	}
	return wrapped;
};

export default withResponseCleanup;
