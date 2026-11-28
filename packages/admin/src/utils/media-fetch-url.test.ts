import { expect, test } from "vitest";
import mediaFetchUrl from "./media-fetch-url";

test("fetches Lucid media on a CDN from the CMS, and leaves other URLs as they are", () => {
	expect(
		mediaFetchUrl("https://media.example.com/cdn/uid/photo.jpg?preset=thumb"),
	).toBe("/cdn/uid/photo.jpg?preset=thumb");
	expect(mediaFetchUrl("https://video.example.com/uid/playlist.m3u8")).toBe(
		"https://video.example.com/uid/playlist.m3u8",
	);
	expect(mediaFetchUrl(`${window.location.origin}/cdn/uid/photo.jpg`)).toBe(
		`${window.location.origin}/cdn/uid/photo.jpg`,
	);
});
