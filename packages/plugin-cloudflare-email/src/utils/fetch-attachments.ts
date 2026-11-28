import { copy } from "@lucidcms/core";
import { getFileMetadata, readBoundedBody } from "@lucidcms/core/extension";
import type {
	EmailAdapterSendParams,
	ServiceResponse,
} from "@lucidcms/core/types";
import { ATTACHMENT_TIMEOUT_MS, MAX_ATTACHMENT_BYTES } from "../constants.js";

/**
 * Downloads attachments within a shared byte limit. Base64 keeps file contents
 * serialisable by the local Send Email binding.
 */
const fetchAttachments = async (
	attachments: EmailAdapterSendParams["attachments"],
): Promise<Awaited<ServiceResponse<EmailAttachment[]>>> => {
	const fetched: EmailAttachment[] = [];
	let totalBytes = 0;

	for (const attachment of attachments ?? []) {
		const signal = AbortSignal.timeout(ATTACHMENT_TIMEOUT_MS);

		let body: Awaited<ReturnType<typeof readBoundedBody>> | undefined;
		let responseType: string | null = null;
		try {
			const response = await fetch(attachment.url, { signal });
			//* Reject partial downloads.
			if (!response.ok || response.status === 206 || !response.body) {
				await response.body?.cancel().catch(() => undefined);
				return {
					error: {
						type: "plugin",
						name: copy("server:plugin.cloudflare.email.attachments.error.name"),
						message: copy(
							"server:plugin.cloudflare.email.attachments.response.unsuccessful",
						),
						status: 400,
					},
					data: undefined,
				};
			}

			responseType = response.headers.get("content-type");
			body = await readBoundedBody(response.body, {
				maxBytes: MAX_ATTACHMENT_BYTES - totalBytes,
				signal,
			});
		} catch {
			//* Report fetch and timeout errors below.
		}

		if (body?.type === "too-large") {
			return {
				error: {
					type: "plugin",
					name: copy("server:plugin.cloudflare.email.attachments.error.name"),
					message: copy(
						"server:plugin.cloudflare.email.attachments.too.large",
						{ data: { max: MAX_ATTACHMENT_BYTES } },
					),
					status: 400,
				},
				data: undefined,
			};
		}
		if (body?.type !== "complete") {
			return {
				error: {
					type: "plugin",
					name: copy("server:plugin.cloudflare.email.attachments.error.name"),
					message: signal.aborted
						? copy("server:plugin.cloudflare.email.attachments.timeout")
						: copy("server:plugin.cloudflare.email.attachments.fetch.failed"),
					status: 400,
				},
				data: undefined,
			};
		}
		totalBytes += body.bytes.byteLength;

		//* Infer missing or generic MIME types from the filename.
		const metadataRes = await getFileMetadata({
			mimeType: responseType,
			fileName: attachment.filename,
		});
		if (metadataRes.error) return metadataRes;

		const type = attachment.contentType ?? metadataRes.data.mimeType;
		const content = body.bytes.toString("base64");
		fetched.push(
			attachment.disposition === "inline"
				? {
						disposition: "inline",
						contentId: attachment.contentId,
						filename: attachment.filename,
						type,
						content,
					}
				: {
						disposition: "attachment",
						filename: attachment.filename,
						type,
						content,
					},
		);
	}

	return { error: undefined, data: fetched };
};

export default fetchAttachments;
