import { expect, test } from "vitest";
import signUrl from "./sign-url.js";

//* vectors from Bunny's reference signer, for the same key, path and expiry
test("signs a playlist folder so its segments share the token", () => {
	expect(
		signUrl({
			hostname: "vz-test.b-cdn.net",
			path: "/abc-123/playlist.m3u8",
			key: "secret-key",
			directory: true,
			expires: 1900000000,
		}),
	).toBe(
		"https://vz-test.b-cdn.net/bcdn_token=HS256-rUbMWMn_1sU2VJ5od851BeFDx1HP5oBzb0Qf7o8iOL8&token_path=%2Fabc-123%2F&expires=1900000000/abc-123/playlist.m3u8",
	);
});

test("signs a single file with a query token", () => {
	expect(
		signUrl({
			hostname: "vz-test.b-cdn.net",
			path: "/abc-123/play_720p.mp4",
			key: "secret-key",
			expires: 1900000000,
		}),
	).toBe(
		"https://vz-test.b-cdn.net/abc-123/play_720p.mp4?token=HS256-04jzSqD312KM7l8qnRBkgpJ46thFe-TSzN48AaPFDLk&expires=1900000000",
	);
});
