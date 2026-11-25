import { createToolkit } from "@lucidcms/core/toolkit";
import type { ServiceFn } from "@lucidcms/core/types";
import type { SubmissionFile } from "../../types.js";

/** A public file as an email links it. */
export type FileLink = { name: string; url: string };

/**
 * Reads where a submission's public files are served, by field name, so emails can link them.
 * Private files have no entry, as only people who can read the submission may download them.
 */
const readFileLinks: ServiceFn<
	[{ files: SubmissionFile[] }],
	Record<string, FileLink[]>
> = async (context, data) => {
	const toolkit = createToolkit(context);
	const links: Record<string, FileLink[]> = {};

	for (const file of data.files) {
		if (!file.public) continue;

		const media = await toolkit.media.getSingle({ id: file.mediaId });
		if (media.error) return media;
		//* a hook may have made the upload private since, and a private file's address serves nothing
		if (!media.data.public) continue;

		links[file.field] = [
			...(links[file.field] ?? []),
			{ name: file.fileName, url: media.data.url },
		];
	}

	return { error: undefined, data: links };
};

export default readFileLinks;
