import { MAX_INPUT_BYTES } from "../constants.js";

/** Creates a fresh web stream for each Images binding operation. */
export const bytesToWebStream = (
	bytes: Uint8Array<ArrayBuffer>,
): ReadableStream<Uint8Array> => new Blob([bytes]).stream();

/**
 * Buffers the source while enforcing Cloudflare's fixed binding input limit.
 * Returns undefined, canceling the stream, as soon as it exceeds the limit.
 */
export const readImageStream = async (
	stream: ReadableStream<Uint8Array>,
): Promise<Uint8Array<ArrayBuffer> | undefined> => {
	const reader = stream.getReader();
	const chunks: Uint8Array[] = [];
	let size = 0;

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.byteLength;

		if (size > MAX_INPUT_BYTES) {
			await reader.cancel();
			return undefined;
		}

		chunks.push(value);
	}

	const bytes = new Uint8Array(size);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return bytes;
};
