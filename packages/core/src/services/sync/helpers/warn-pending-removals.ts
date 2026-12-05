import constants from "../../../constants/constants.js";
import logger from "../../../libs/logger/index.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Warns on each sync about pending collection or locale removals and their purge dates. */
const warnPendingRemovals = (props: {
	label: "collections" | "locales";
	removed: Array<{ key: string; removedAt: string | Date | null }>;
	retentionDays: number;
}) => {
	if (props.removed.length === 0) return;

	const removals = props.removed.map((removal) => {
		const removedAt = removal.removedAt
			? new Date(removal.removedAt)
			: new Date();
		const deletesAfter = new Date(
			removedAt.getTime() + props.retentionDays * DAY_MS,
		);
		return `${removal.key} (after ${deletesAfter.toISOString().slice(0, 10)})`;
	});

	logger.warn({
		message: `These ${props.label} are no longer in your config, so their content will be permanently deleted: ${removals.join(", ")}. Add them back to keep it.`,
		scope: constants.logScopes.sync,
	});
};

export default warnPendingRemovals;
