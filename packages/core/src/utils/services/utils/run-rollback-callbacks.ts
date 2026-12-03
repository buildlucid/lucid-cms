import constants from "../../../constants/constants.js";
import type { LucidDatabase } from "../../../libs/db/client/index.js";
import logger from "../../../libs/logger/index.js";

/** Runs rollback callbacks and logs their errors. */
const runRollbackCallbacks = async (db: LucidDatabase) => {
	for (const error of await db.runRollbackCallbacks()) {
		logger.error({
			error,
			event: "db.after-rollback.failed",
			message: "Work queued to run after a rollback failed",
			scope: constants.logScopes.lucid,
		});
	}
};

export default runRollbackCallbacks;
