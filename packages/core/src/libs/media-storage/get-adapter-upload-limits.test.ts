import { expect, test } from "vitest";
import getAdapterUploadLimits from "./get-adapter-upload-limits.js";
import type { MediaStorageAdapterConfig } from "./types.js";

const config = (storageAdapters: unknown[]) => ({
	media: {
		storageAdapters: storageAdapters as MediaStorageAdapterConfig[],
		limits: {
			storageBytes: false as const,
			uploadBytes: 50,
			uploadBytesByType: { video: 500, image: 20 },
		},
	},
});

test("gives the limits of the types routed to an adapter, leaving out types another lists", () => {
	const limits = getAdapterUploadLimits(
		config([
			{ key: "files" },
			{ key: "video", types: ["video"] },
			() => ({ key: "unread", types: ["audio"] }),
		]),
		"files",
	);

	expect(limits).toEqual([
		{ type: "image", bytes: 20 },
		{ type: "audio", bytes: 50 },
		{ type: "document", bytes: 50 },
		{ type: "archive", bytes: 50 },
		{ type: "unknown", bytes: 50 },
	]);
});
