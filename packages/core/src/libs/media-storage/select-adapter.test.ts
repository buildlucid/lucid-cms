import { expect, test } from "vitest";
import selectMediaStorageAdapter from "./select-adapter.js";
import type { ResolvedMediaStorageAdapter } from "./types.js";

const adapter = (key: string, types?: ResolvedMediaStorageAdapter["types"]) =>
	({ key, types }) as ResolvedMediaStorageAdapter;

test("sends a type to the adapter that lists it before one that stores every type", () => {
	const files = adapter("files");
	const video = adapter("video", ["video"]);

	expect(selectMediaStorageAdapter([files, video], "video")).toBe(video);
	expect(selectMediaStorageAdapter([files, video], "image")).toBe(files);
});

test("finds no adapter when none stores the type", () => {
	expect(
		selectMediaStorageAdapter([adapter("video", ["video"])], "image"),
	).toBeUndefined();
});
