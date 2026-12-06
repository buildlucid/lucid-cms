import type { AgentMessage } from "@types";
import { expect, it } from "vitest";
import {
	type AgentToolPart,
	generatingMediaType,
	groupTools,
	imageAspectRatio,
	isToolRow,
	partGroupAt,
	retriedToolIds,
} from "./agent-tools";

const tool = (
	id: string,
	key: string,
	status: AgentToolPart["status"],
): AgentToolPart => ({
	type: "tool",
	id,
	key,
	summary: { type: "lucid.literal", value: key },
	detailsAvailable: true,
	status,
});
const message = (
	id: string,
	runId: string | null,
	parts: AgentToolPart[],
): AgentMessage => ({
	id,
	conversationId: "conversation",
	runId,
	position: 0,
	role: "assistant",
	parts,
	createdAt: null,
});

it("marks failures retried only once a later call to the same tool in the run completes", () => {
	expect(
		retriedToolIds([
			message("m1", "run-1", [
				tool("create-1", "lucid_documents_create", "failed"),
				tool("search", "lucid_web_search", "failed"),
			]),
			message("m2", "run-1", [
				tool("create-2", "lucid_documents_create", "failed"),
				tool("create-3", "lucid_documents_create", "complete"),
				tool("update-1", "lucid_documents_update", "failed"),
			]),
			message("m3", "run-2", [
				tool("search-2", "lucid_web_search", "complete"),
			]),
		]),
	).toEqual(new Set(["create-1", "create-2"]));
});

it("shows a placeholder only while a media tool runs, not while it waits on the person", () => {
	const generating = tool("image", "lucid_media_generate_image", "running");
	expect(generatingMediaType(generating)).toBe("image");
	expect(
		generatingMediaType({ ...generating, key: "lucid_media_edit_image" }),
	).toBe("image");
	expect(
		generatingMediaType({ ...generating, key: "lucid_media_generate_audio" }),
	).toBe("audio");
	expect(generatingMediaType({ ...generating, status: "pending" })).toBe(
		undefined,
	);
	expect(generatingMediaType({ ...generating, status: "complete" })).toBe(
		undefined,
	);
	expect(
		generatingMediaType(tool("search", "lucid_web_search", "running")),
	).toBeUndefined();
	expect(isToolRow(generating)).toBe(true);
});

it("reads the tile's shape from the requested aspect ratio", () => {
	expect(imageAspectRatio({ aspectRatio: "3:2" })).toBe(1.5);
	expect(imageAspectRatio({ aspectRatio: "9:16" })).toBeCloseTo(9 / 16);
	expect(imageAspectRatio({ aspectRatio: "auto" })).toBe(1);
	expect(imageAspectRatio(undefined)).toBe(1);
});

it("groups consecutive matching parts from the first one only", () => {
	const parts = [
		tool("a", "lucid_media_update", "complete"),
		tool("b", "lucid_media_update", "failed"),
		{ type: "text" as const, text: "Done" },
		tool("c", "lucid_media_update", "complete"),
	];

	expect(partGroupAt(parts, 0, isToolRow)).toEqual({
		parts: [parts[0], parts[1]],
		latest: parts[1],
		lastIndex: 1,
	});
	expect(partGroupAt(parts, 1, isToolRow)).toBeUndefined();
	expect(partGroupAt(parts, 3, isToolRow)?.parts).toEqual([parts[3]]);
});

it("groups tools by resource without the lucid_ prefix, keeping keys without an action as their own group", () => {
	expect(
		groupTools([
			"lucid_documents_find",
			"lucid_documents_list_versions",
			"lucid_media_get",
			"search",
		]),
	).toEqual([
		{
			key: "documents",
			label: "Documents",
			actions: ["find", "list versions"],
		},
		{ key: "media", label: "Media", actions: ["get"] },
		{ key: "search", label: "Search", actions: [] },
	]);
});
