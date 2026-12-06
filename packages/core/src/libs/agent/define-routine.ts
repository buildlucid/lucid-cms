import dedent from "../../utils/helpers/dedent.js";
import { normalizeCopy } from "../i18n/copy.js";
import type { DefineRoutineOptions, RoutineDefinition } from "./types.js";

/**
 * Defines a code-managed system routine triggered by a schedule, content events or both.
 * @remarks Agent managers can pause, start and review runs in the admin.
 * Runs never wait for a person; tools needing confirmation are refused unless overridden with `requiresConfirmation: false`.
 */
const defineRoutine = <const Key extends string>(
	options: DefineRoutineOptions<Key>,
): RoutineDefinition<Key> => ({
	type: "routine-definition",
	key: options.key,
	label: normalizeCopy(options.label),
	instructions: dedent(options.instructions),
	conversationMode: options.conversationMode ?? "new",
	model: options.model,
	//* unset settings are dropped so sync compares code and stored settings exactly
	toolSettings: Object.fromEntries(
		Object.entries(options.toolSettings ?? {}).map(
			([toolKey, { requiresConfirmation }]) => [
				toolKey,
				requiresConfirmation === undefined ? {} : { requiresConfirmation },
			],
		),
	),
	requires: options.requires ?? [],
	schedule: options.schedule
		? {
				cron: options.schedule.cron.trim().split(/\s+/).join(" "),
				timezone: (options.schedule.timezone ?? "UTC").trim(),
			}
		: null,
	events: options.events ?? [],
});

export default defineRoutine;
