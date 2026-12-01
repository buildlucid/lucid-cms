import type { MediaStorageAdapterStreamBody } from "./types.js";

const readBody = async (body: MediaStorageAdapterStreamBody) => {
	if (body instanceof Uint8Array) {
		return body;
	}

	if (body instanceof ReadableStream) {
		const reader = body.getReader();
		const chunks: Uint8Array[] = [];

		while (true) {
			const result = await reader.read();
			if (result.done) break;
			chunks.push(result.value);
		}

		return Buffer.concat(chunks);
	}

	const chunks: Uint8Array[] = [];
	for await (const chunk of body) {
		chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
	}

	return Buffer.concat(chunks);
};

export default readBody;
