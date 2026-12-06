import type { AgentRunnerToolKey } from "@lucidcms/types";
import z from "zod";
import constants from "../../constants/constants.js";
import { agentAttachableReferenceInputSchema } from "../../schemas/agent-references.js";
import { agentRunOutcomeSchema } from "../../schemas/agent.js";
import { copy } from "../i18n/index.js";
import type { ResolvedAdminCopy } from "../i18n/types.js";
import type { RunMode } from "./types.js";

type RunnerToolContext = {
	mode: RunMode;
	/** Whether a person can answer the run, which excludes system runs. */
	attended: boolean;
	hasSkills: boolean;
	hasHistory: boolean;
};

type RunnerToolDefinition = {
	key: AgentRunnerToolKey;
	label: ResolvedAdminCopy;
	description: string;
	input: z.ZodObject;
	available: (context: RunnerToolContext) => boolean;
};

const progressInput = z.object({
	message: z
		.string()
		.max(2000)
		.trim()
		.min(1)
		.describe("The message to show in the chat."),
});
const skillInput = z.object({ key: z.string() });
const finishInput = z.object({
	outcome: agentRunOutcomeSchema,
	summary: z.string().trim().min(1).max(4000),
});

/** Defines reserved tools the runner executes without confirmation, with handlers in `services/agent/helpers/runner-tools`. */
const runnerTools = {
	previewMedia: {
		key: "lucid_media_preview",
		label: copy("admin:core.tools.lucid_media_preview.label"),
		description: `Display up to ${constants.agent.previewMediaLimit} Lucid images, videos, or audio files in this chat as a preview gallery.`,
		input: z
			.object({
				mediaIds: z
					.array(z.number().int().positive())
					.min(1)
					.max(constants.agent.previewMediaLimit),
			})
			.strict(),
		available: () => true,
	},
	references: {
		key: "lucid_references_list",
		label: copy("admin:core.tools.lucid_references_list.label"),
		description:
			"List media, documents and requests linked to this chat, including reference IDs, names, media file types, and whether the tool that linked them manages them.",
		input: z.object({ offset: z.number().int().nonnegative().default(0) }),
		available: () => true,
	},
	registerReferences: {
		key: "lucid_references_register",
		label: copy("admin:core.tools.lucid_references_register.label"),
		description:
			"Link documents, media or requests to this chat. Nothing else can be linked.",
		input: z.object({
			references: z.array(agentAttachableReferenceInputSchema).min(1).max(50),
		}),
		available: () => true,
	},
	removeReference: {
		key: "lucid_references_remove",
		label: copy("admin:core.tools.lucid_references_remove.label"),
		description:
			"Remove a tool-added reference from this chat without deleting its resource. Message attachments are managed by the person in the chat UI, and managed references by the tool that linked them.",
		input: z.object({ referenceId: z.uuid() }),
		available: () => true,
	},
	ask: {
		key: "lucid_user_ask",
		label: copy("admin:core.tools.lucid_user_ask.label"),
		description:
			"Ask the person a question, with optional choices, and pause this run until they respond.",
		input: z.object({
			question: z.string().min(1).max(2000),
			options: z.array(z.string().max(200)).max(10).optional(),
		}),
		available: ({ attended }) => attended,
	},
	progress: {
		key: "lucid_progress_share",
		label: copy("admin:core.tools.lucid_progress_share.label"),
		description: "Show a progress message in the chat without ending this run.",
		input: progressInput,
		available: () => true,
	},
	history: {
		key: "lucid_history_read",
		label: copy("admin:core.tools.lucid_history_read.label"),
		description:
			"Recover earlier chat messages and tool results, including summarized or truncated history. Without messageId, returns a paginated list; with messageId, returns that message in character pages.",
		input: z.object({
			messageId: z.uuid().optional(),
			after: z.number().int().nonnegative().default(0),
			offset: z.number().int().nonnegative().default(0),
		}),
		available: ({ hasHistory }) => hasHistory,
	},
	skill: {
		key: "lucid_skills_load",
		label: copy("admin:core.tools.lucid_skills_load.label"),
		description: "Load task instructions for a configured skill by key.",
		input: skillInput,
		available: ({ hasSkills }) => hasSkills,
	},
	finish: {
		key: "lucid_run_finish",
		label: copy("admin:core.tools.lucid_run_finish.label"),
		description:
			"End this routine run with an outcome and a short summary for run history and future runs. Requires a reply with the result first.",
		input: finishInput,
		available: ({ mode }) => mode === "routine",
	},
} as const satisfies Record<string, RunnerToolDefinition>;

export const runnerToolKeys: ReadonlySet<string> = new Set(
	Object.values(runnerTools).map((tool) => tool.key),
);

/** The runner tools offered for a model turn. Config checks use the same list, so both agree. */
export const getRunnerTools = (
	props: RunnerToolContext,
): RunnerToolDefinition[] =>
	Object.values(runnerTools).filter((tool) => tool.available(props));

export default runnerTools;
