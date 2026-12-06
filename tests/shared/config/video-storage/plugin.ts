import path from "node:path";
import { definePlugin, defineSeed, LucidError } from "@lucidcms/core";
import type { LucidPlugin } from "@lucidcms/core/types";
import { filesystemStorageAdapter } from "@lucidcms/filesystem";
import { files } from "#harness/config";
import { getUploadDir } from "../fragments/node-media.ts";

/** The test video adapter, upload subdirectory and seed key. */
export const VIDEO_STORAGE = {
	adapterKey: "harness-videos",
	folder: "harness-videos",
	seed: "harness:media-routing",
	image: files.png(),
	video: files.mp4(),
} as const;

/**
 * Adds separate filesystem storage for videos. The seed writes to both adapters
 * because the filesystem plugin's upload route only writes to its own adapter.
 */
const videoStoragePlugin: LucidPlugin = () =>
	definePlugin({
		key: "harness-video-storage",
		configure: (draft) => {
			const uploadDir = getUploadDir(draft, "video storage");

			draft.media.storageAdapters.push({
				...filesystemStorageAdapter({
					uploadDir: path.join(uploadDir, VIDEO_STORAGE.folder),
				}),
				key: VIDEO_STORAGE.adapterKey,
				types: ["video"],
			});
			draft.seeds.push({
				key: VIDEO_STORAGE.seed,
				seed: defineSeed({
					run: async ({ toolkit }) => {
						for (const file of [VIDEO_STORAGE.image, VIDEO_STORAGE.video]) {
							const uploaded = await toolkit.media.uploadFile({
								file: {
									fileName: file.name,
									mimeType: file.mimeType,
									body: file.bytes,
								},
								actor: { type: "system" },
								public: true,
								title: [{ localeCode: null, value: file.name }],
							});
							if (uploaded.error) throw new LucidError(uploaded.error);
						}
					},
				}),
			});
		},
	});

export default videoStoragePlugin;
