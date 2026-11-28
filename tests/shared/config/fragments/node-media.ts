import os from "node:os";
import path from "node:path";
import { LucidError } from "@lucidcms/core";
import type {
	FileSystemStorageAdapterOptions,
	MediaStorageAdapterConfig,
	MediaStorageAdapterInstance,
} from "@lucidcms/core/types";
import { filesystem } from "@lucidcms/filesystem";
import { sharp } from "@lucidcms/sharp";

/**
 * Registers filesystem storage in `HARNESS_UPLOADS` and Sharp for Node. Keeps storage configured
 * for CLI runs. Separate from Worker-compatible `media.ts`.
 */
export const nodeMediaPlugins = (directory: string | undefined) => [
	filesystem({
		uploadDir: directory ?? path.join(os.tmpdir(), "lucid-harness-uploads"),
	}),
	sharp(),
];

const isFileSystemAdapter = (
	adapter: MediaStorageAdapterConfig,
): adapter is MediaStorageAdapterInstance<FileSystemStorageAdapterOptions> =>
	typeof adapter === "object" &&
	!(adapter instanceof Promise) &&
	adapter.key === "file-system";

/**
 * The upload folder of the filesystem storage `nodeMediaPlugins` registers, for harness plugins
 * that keep their own files beside it. Throws when the step's setup has no filesystem storage.
 */
export const getUploadDir = (
	draft: { media: { storageAdapters: MediaStorageAdapterConfig[] } },
	step: string,
) => {
	const uploadDir = draft.media.storageAdapters
		.find(isFileSystemAdapter)
		?.getOptions?.().uploadDir;
	if (!uploadDir) {
		throw new LucidError({
			message: `The ${step} step needs the filesystem plugin.`,
		});
	}
	return uploadDir;
};
