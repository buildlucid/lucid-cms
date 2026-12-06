import { validateSignedMediaUrl } from "@lucidcms/core/extension";
import type { ServiceContext } from "@lucidcms/core/types";
import { describe, expect, it, vi } from "vitest";
import { DOWNLOAD_PATH, UPLOAD_PATH } from "../constants.js";
import plugin from "../plugin.js";
import downloadSingle from "./download-single.js";
import uploadSingle from "./upload-single.js";

const readSignedUrl = (value: string) => {
	const query = new URL(value).searchParams;
	const key = query.get("key");
	const token = query.get("token");
	const timestamp = query.get("timestamp");
	if (!key || !token || !timestamp) throw new Error("Missing signed URL data");
	return { key, token, timestamp };
};

describe("filesystem signed URLs", () => {
	it("signs uploads and downloads with the signing key and verifies them with secrets.signing", async () => {
		const defaults = plugin().defaults;
		const configured =
			defaults && typeof defaults !== "function"
				? defaults.media?.storageAdapters?.[0]
				: undefined;
		if (!configured) {
			throw new Error("Missing filesystem adapter defaults");
		}
		const storage = await (typeof configured === "function"
			? configured()
			: configured);
		const body = Buffer.from("signed media");
		//* services reach storage through the context, where operations return service results
		const stream = vi.fn(async () => ({
			error: undefined,
			data: { body, contentLength: body.length, contentType: "text/plain" },
		}));
		const upload = vi.fn(async () => ({
			error: undefined,
			data: { etag: "uploaded" },
		}));
		// These services only use config secrets and the media storage adapter.
		const context = {
			config: {
				secrets: {
					encryption: "encryption-secret",
					signing: "signing-secret",
				},
			},
			mediaStorage: [{ ...storage, stream, upload }],
		} as unknown as ServiceContext;
		const signingKey = context.config.secrets.signing;
		const params = {
			url: "https://cms.example.com",
			key: "file.txt",
			signingKey,
			fileName: "file.txt",
			extension: "txt",
		};

		const download = await storage.getDownloadUrl(context, params);
		const downloadData = readSignedUrl(download.url);
		expect(
			validateSignedMediaUrl({
				...downloadData,
				path: DOWNLOAD_PATH,
				signingKey,
				query: { fileName: params.fileName, extension: params.extension },
			}),
		).toBe(true);
		const downloaded = await downloadSingle(context, {
			...downloadData,
			fileName: params.fileName,
			extension: params.extension,
		});
		expect(downloaded.error).toBeUndefined();
		expect(downloaded.data?.body).toBe(body);
		expect(stream).toHaveBeenCalledOnce();

		const session = await storage.createUploadSession(context, {
			...params,
			mimeType: "text/plain",
			size: body.length,
		});
		if (session.protocol !== "http") {
			throw new Error("Could not create signed upload session");
		}
		const uploadData = readSignedUrl(session.request.url);
		expect(
			validateSignedMediaUrl({
				...uploadData,
				path: UPLOAD_PATH,
				signingKey,
				query: {
					mimeType: "text/plain",
					extension: params.extension,
					size: body.length,
				},
			}),
		).toBe(true);
		const uploaded = await uploadSingle(context, {
			...uploadData,
			body: new Blob([body]).stream(),
			signal: new AbortController().signal,
			mimeType: "text/plain",
			extension: params.extension,
			size: body.length,
		});
		expect(uploaded.error).toBeUndefined();
		expect(uploaded.data).toBe(true);
		expect(upload).toHaveBeenCalledOnce();
	});
});
