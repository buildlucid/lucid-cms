import constants from "../../../../constants/constants.js";
import { copy } from "../../../../libs/i18n/index.js";
import readBoundedBody from "../../../../libs/media-storage/read-bounded-body.js";
import type { ServiceFn } from "../../../../utils/services/types.js";

/** Redirects a download follows, such as from a site's CDN route to a video provider's signed URL. */
const MAX_REDIRECTS = 3;

/**
 * Downloads an exported file from the site it was exported from, within this site's upload limit
 * for its type.
 * @remarks Uses the runtime's public fetch, which refuses private addresses and doesn't follow
 * redirects itself, so each redirect is checked by it again.
 */
const downloadTransferFile: ServiceFn<
	[{ url: string; maxBytes: number }],
	Buffer
> = async (context, data) => {
	const fetchPublic = context.runtimeContext?.fetchPublic;
	const url = URL.canParse(data.url) ? new URL(data.url) : undefined;
	if (
		fetchPublic &&
		(url?.protocol === "https:" || url?.protocol === "http:")
	) {
		const signal = AbortSignal.timeout(constants.transfer.downloadTimeout);
		try {
			let target = url;
			let response = await fetchPublic(target, { signal });
			let redirects = 0;
			while (
				redirects < MAX_REDIRECTS &&
				response.status >= 300 &&
				response.status < 400 &&
				response.headers.has("location")
			) {
				const location = new URL(
					response.headers.get("location") ?? "",
					target,
				);
				if (location.protocol !== "https:" && location.protocol !== "http:") {
					break;
				}
				await response.body?.cancel();
				target = location;
				response = await fetchPublic(target, { signal });
				redirects++;
			}
			const body =
				response.ok && response.body
					? await readBoundedBody(response.body, {
							maxBytes: data.maxBytes,
							signal,
						})
					: undefined;
			if (body?.type === "too-large") {
				return {
					error: {
						status: 413,
						message: copy("server:core.transfer.media.too.large"),
					},
					data: undefined,
				};
			}
			if (body?.type === "complete") {
				return { error: undefined, data: body.bytes };
			}
		} catch {
			//* refused addresses and timeouts fail like any other download
		}
	}

	return {
		error: {
			status: 424,
			message: copy("server:core.transfer.media.download.failed"),
		},
		data: undefined,
	};
};

export default downloadTransferFile;
