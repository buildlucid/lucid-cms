import { expect, test, vi } from "vitest";
import type { ServiceContext } from "../../utils/services/types.js";
import type { ResolvedMediaStorageAdapter } from "../media-storage/types.js";
import combineMediaDelivery from "./combine-delivery.js";
import type { MediaDeliveryFile } from "./types.js";

const file = (adapterKey: string): MediaDeliveryFile => ({
	uid: "uid",
	key: "key",
	fileName: "clip.mp4",
	type: "video",
	mimeType: "video/mp4",
	extension: "mp4",
	width: null,
	height: null,
	duration: null,
	focalPoint: null,
	hdr: null,
	public: true,
	storage: { adapterKey, adapterData: null },
});

//* delivery reads nothing from the context here
const context = {} as ServiceContext;

test("lets a storage adapter deliver its own files, and the delivery adapter the rest", async () => {
	const video = {
		key: "video",
		delivery: {
			resolveFile: () => ({ type: "unsupported" as const }),
			resolveVideo: () => ({
				sources: [{ source: "hls", mimeType: "x", kind: "hls" as const }],
			}),
			redirect: () => "https://video.example.com/signed",
		},
	} as unknown as ResolvedMediaStorageAdapter;
	const resolveFile = vi.fn(() => ({ type: "lucid" as const }));
	const delivery = combineMediaDelivery(
		{ type: "media-delivery-adapter", key: "passthrough", resolveFile },
		[video],
	);

	expect(
		delivery.resolveVideo?.(context, { url: "", file: file("video") })?.sources,
	).toHaveLength(1);
	expect(
		await delivery.redirect?.(context, { url: "", file: file("video") }),
	).toBe("https://video.example.com/signed");
	expect(
		delivery.resolveVideo?.(context, { url: "", file: file("files") }),
	).toBeNull();
	expect(
		await delivery.redirect?.(context, { url: "", file: file("files") }),
	).toBeNull();
	//* the video adapter declines to resolve its file's URL, so the delivery adapter resolves it
	expect(
		delivery.resolveFile(context, { url: "", file: file("video") }),
	).toEqual({
		type: "lucid",
	});
	expect(resolveFile).toHaveBeenCalledOnce();
});
