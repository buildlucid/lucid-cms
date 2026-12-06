import crypto from "node:crypto";
import { expect, test, vi } from "vitest";
import webhookRoute from "./webhook.js";

const route = webhookRoute({ libraryId: "123", readOnlyApiKey: "read-only" });

const call = async (body: string, signature: string) => {
	const refreshFile = vi
		.fn()
		.mockResolvedValue({ error: undefined, data: null });
	const hono = {
		req: {
			arrayBuffer: async () => new TextEncoder().encode(body).buffer,
			header: (name: string) =>
				({
					"x-bunnystream-signature": signature,
					"x-bunnystream-signature-version": "v1",
					"x-bunnystream-signature-algorithm": "hmac-sha256",
				})[name],
		},
		status: vi.fn(),
		body: vi.fn(() => new Response(null, { status: 204 })),
	};
	const response = route.handler({
		hono,
		toolkit: { media: { refreshFile } },
	} as never);
	return { response, refreshFile };
};
const sign = (body: string) =>
	crypto.createHmac("sha256", "read-only").update(body).digest("hex");

test("refreshes the video a signed webhook names", async () => {
	const body = JSON.stringify({ VideoLibraryId: 123, VideoGuid: "video-id" });
	const { response, refreshFile } = await call(body, sign(body));

	await response;
	expect(refreshFile).toHaveBeenCalledWith({
		adapterKey: "bunny-stream",
		key: "video-id",
		actor: { type: "system" },
	});
});

test("ignores another library's webhooks and refuses unsigned ones", async () => {
	const other = JSON.stringify({ VideoLibraryId: 9, VideoGuid: "video-id" });
	const ignored = await call(other, sign(other));
	await ignored.response;
	expect(ignored.refreshFile).not.toHaveBeenCalled();

	const unsigned = await call(other, "bad");
	await expect(unsigned.response).rejects.toMatchObject({
		error: { status: 401 },
	});
	expect(unsigned.refreshFile).not.toHaveBeenCalled();
});
