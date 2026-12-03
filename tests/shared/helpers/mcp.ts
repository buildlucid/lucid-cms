import type { Lucid } from "#harness/client";

export type McpRpcResponse = {
	result?: {
		tools?: Array<{ name: string }>;
		content?: Array<{ type: string; text?: string }>;
		structuredContent?: unknown;
		isError?: boolean;
	};
	error?: { code: number; message: string };
};

/** Sends one JSON-RPC call to the MCP endpoint. */
export const mcpRpc = async (
	lucid: Lucid,
	authorization: string | null,
	method: string,
	params: Record<string, unknown> = {},
) => {
	const response = await lucid.session().fetch("/mcp", {
		method: "POST",
		headers: {
			accept: "application/json, text/event-stream",
			"content-type": "application/json",
			"mcp-protocol-version": "2025-06-18",
			...(authorization ? { authorization } : {}),
		},
		body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
	});
	const text = await response.text();
	//* the server may answer with one server-sent event rather than plain JSON
	const json = response.headers.get("content-type")?.includes("event-stream")
		? text
				.split("\n")
				.find((line) => line.startsWith("data:"))
				?.slice("data:".length)
		: text;
	return {
		status: response.status,
		headers: response.headers,
		body: (json ? JSON.parse(json) : null) as McpRpcResponse | null,
	};
};
