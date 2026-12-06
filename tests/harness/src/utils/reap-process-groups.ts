/**
 * Tracks command groups over IPC. Cleans up any remaining groups when the parent disconnects,
 * including after a forced exit.
 */
import endProcessGroup from "./end-process-group.ts";

/** Registers or clears a command group. */
export type ReaperMessage = { type: "add" | "remove"; group: number };

const groups = new Set<number>();

process.on("message", (message) => {
	const { type, group } = message as ReaperMessage;
	if (type === "add") {
		groups.add(group);
	} else {
		groups.delete(group);
	}
});

process.once("disconnect", async () => {
	await Promise.all([...groups].map((group) => endProcessGroup(group)));
	process.exit(0);
});
