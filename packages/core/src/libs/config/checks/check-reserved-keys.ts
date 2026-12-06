import constants from "../../../constants/constants.js";
import type { ResolvedLucidConfig } from "../../../types/config.js";

const reservedAreas = new Set<string>(constants.reservedKeyAreas);

/** Throws when a key starts with an area Lucid owns, such as `users` in `users:export`. */
const checkArea = (key: string, subject: string) => {
	const area = key.split(":", 1)[0] ?? key;
	if (!reservedAreas.has(area)) return;

	throw new Error(
		`${subject} starts with "${area}:", an area reserved by Lucid. Start it with your plugin or project name instead.`,
	);
};

/**
 * Keeps project and plugin access permissions, scopes, jobs and notification types out of the
 * areas Lucid owns. Pass the config's own definitions, before Lucid adds its core ones.
 */
const checkReservedKeys = (
	config: Pick<ResolvedLucidConfig, "access" | "jobs" | "notifications">,
) => {
	for (const group of config.access) {
		for (const key of Object.keys(group.permissions ?? {})) {
			checkArea(key, `Permission "${key}" in access group "${group.key}"`);
		}
		for (const key of Object.keys(group.scopes ?? {})) {
			checkArea(key, `Scope "${key}" in access group "${group.key}"`);
		}
	}
	for (const job of config.jobs) {
		checkArea(job.key, `Job key "${job.key}"`);
	}
	for (const notification of config.notifications) {
		checkArea(notification.key, `Notification key "${notification.key}"`);
	}
};

export default checkReservedKeys;
