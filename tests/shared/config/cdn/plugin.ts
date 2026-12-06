import { appendFile, readFile } from "node:fs/promises";
import { definePlugin } from "@lucidcms/core";
import type { LucidPlugin } from "@lucidcms/core/types";
import { getUploadDir } from "../fragments/node-media.ts";

/** The harness CDN's origin, the header it puts a response's tags in, and the file each purge is written to. */
export const HARNESS_CDN = {
	url: "https://cdn.harness.invalid",
	tagHeader: "x-harness-cdn-tags",
	purgeLog: (uploadDir: string) => `${uploadDir}.cdn-purges`,
} as const;

/** The tags of each purge so far, oldest first, for a database's upload folder. */
export const readCdnPurges = async (uploadDir: string): Promise<string[][]> => {
	const log = await readFile(HARNESS_CDN.purgeLog(uploadDir), "utf8").catch(
		() => "",
	);
	return log
		.split("\n")
		.filter(Boolean)
		.map((line) => line.split(","));
};

/**
 * Puts a CDN in front of the CMS that shows the tags of each response it may keep, and writes
 * each purge beside the upload folder, so tests can see what a change purges.
 */
const cdnPlugin: LucidPlugin = () =>
	definePlugin({
		key: "harness-cdn",
		configure: (draft) => {
			const uploadDir = getUploadDir(draft, "CDN");

			draft.cdn = {
				adapter: {
					type: "cdn-adapter",
					key: "harness-cdn",
					url: HARNESS_CDN.url,
					cache: {
						headers: (_context, policy) => ({
							[HARNESS_CDN.tagHeader]: policy.tags.join(","),
						}),
						purge: (_context, { tags }) =>
							appendFile(
								HARNESS_CDN.purgeLog(uploadDir),
								`${tags.join(",")}\n`,
							),
					},
				},
			};
		},
	});

export default cdnPlugin;
