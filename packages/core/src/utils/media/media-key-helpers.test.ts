import crypto from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import buildDownloadContentDisposition from "./build-download-content-disposition.js";
import createMediaUrl from "./create-media-url.js";
import formatMediaPath from "./format-media-path.js";
import generateKey from "./generate-key.js";
import generateProcessKey from "./generate-process-key.js";
import getDownloadFileName from "./get-download-file-name.js";

describe("media key helpers", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("generates UUID-based keys", () => {
		vi.spyOn(crypto, "randomUUID").mockReturnValue(
			"123e4567-e89b-12d3-a456-426614174000",
		);

		const result = generateKey({ name: "Screenshot 2026-02-13 at 10.png" });

		expect(result.error).toBeUndefined();
		expect(result.data).toBe("123e4567e89b12d3a456426614174000");
	});

	it("serves media at its uid with a readable file name", () => {
		expect(
			formatMediaPath({
				uid: "123e4567-e89b-12d3-a456-426614174000",
				fileName: "Screenshot 2026-02-13 at 10.png",
				extension: "png",
			}),
		).toBe(
			"123e4567-e89b-12d3-a456-426614174000/screenshot-2026-02-13-at-10.png",
		);
	});

	it("serves media at its uid alone when it has no file name", () => {
		expect(
			formatMediaPath({
				uid: "123e4567-e89b-12d3-a456-426614174000",
				fileName: null,
			}),
		).toBe("123e4567-e89b-12d3-a456-426614174000");
	});

	it("generates processed image keys", () => {
		expect(
			generateProcessKey({
				key: "123e4567e89b12d3a456426614174000",
				options: {
					width: 400,
					format: "webp",
				},
				extension: "png",
			}),
		).toBe("processed/123e4567e89b12d3a456426614174000/w400-fwebp");
	});

	it("includes non-zero rotation in processed image keys", () => {
		expect(
			generateProcessKey({
				key: "123e4567e89b12d3a456426614174000",
				options: {
					rotate: 90,
					format: "webp",
				},
				extension: "png",
			}),
		).toBe("processed/123e4567e89b12d3a456426614174000/r90-fwebp");

		expect(
			generateProcessKey({
				key: "123e4567e89b12d3a456426614174000",
				options: {
					rotate: 0,
					format: "webp",
				},
				extension: "png",
			}),
		).toBe("processed/123e4567e89b12d3a456426614174000/fwebp");
	});

	it("keeps a source key with slashes apart from another's variants", () => {
		const variant = (key: string, width: number) =>
			generateProcessKey({ key, options: { width, format: "webp" } });

		expect(variant("folder/picture-w400", 100)).toBe(
			"processed/folder%2Fpicture-w400/w100-fwebp",
		);
		expect(variant("folder/picture-w400", 100)).not.toBe(
			variant("folder/picture", 400),
		);
	});

	it("includes the focal point in processed image keys, so moving it gives new keys", () => {
		expect(
			generateProcessKey({
				key: "123e4567e89b12d3a456426614174000",
				options: { width: 400, format: "webp" },
				focalPoint: { x: 0.25, y: 0.75 },
			}),
		).toBe("processed/123e4567e89b12d3a456426614174000/w400-p2500x7500-fwebp");
	});

	it("creates media URLs from the uid, with the query that picks a variant", () => {
		expect(
			createMediaUrl({
				host: "https://example.com",
				uid: "123e4567-e89b-12d3-a456-426614174000",
				fileName: "Screenshot 2026-02-13 at 10.png",
				extension: "webp",
				query: {
					preset: "thumbnail-small",
					format: "webp",
				},
			}),
		).toBe(
			"https://example.com/cdn/123e4567-e89b-12d3-a456-426614174000/screenshot-2026-02-13-at-10.webp?preset=thumbnail-small&format=webp",
		);
	});

	it("prefers the stored file name for downloads", () => {
		expect(
			getDownloadFileName({
				key: "123e4567e89b12d3a456426614174000",
				fileName: "Screenshot 2026-02-13 at 10.png",
			}),
		).toBe("Screenshot 2026-02-13 at 10.png");
	});

	it("falls back to the canonical basename for downloads", () => {
		expect(
			getDownloadFileName({
				key: "123e4567e89b12d3a456426614174000",
				extension: "png",
			}),
		).toBe("123e4567e89b12d3a456426614174000.png");
	});

	it("sanitizes persisted download file names before using them in headers", () => {
		expect(
			getDownloadFileName({
				key: "123e4567e89b12d3a456426614174000",
				fileName: '../"Quarterly\r\nReport".pdf',
			}),
		).toBe("Quarterly Report.pdf");
	});

	it("builds a safe attachment content disposition header", () => {
		expect(
			buildDownloadContentDisposition({
				key: "123e4567e89b12d3a456426614174000",
				fileName: '../"Quarterly\r\nReport".pdf',
			}),
		).toBe(
			"attachment; filename=\"Quarterly Report.pdf\"; filename*=UTF-8''Quarterly%20Report.pdf",
		);
	});
});
