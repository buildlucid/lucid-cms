import constants from "../../../../constants/constants.js";
import logger from "../../../logger/index.js";
import issuePath from "../../../standard-schema/issue-path.js";
import type { StandardSchemaV1 } from "../../../standard-schema/types.js";
import type { QueryExecutionMeta } from "./executor.js";

/** Logs query response validation failures with field paths. */
const logValidationFailure = (props: {
	meta: QueryExecutionMeta;
	issues: readonly StandardSchemaV1.Issue[];
}) => {
	logger.error({
		event: "query.response.validation.failed",
		message: "Response validation failed",
		scope: constants.logScopes.query,
		data: {
			table: props.meta.tableName,
			method: props.meta.method,
			executionTime: props.meta.executionTime,
			issues: props.issues.map((issue) => ({
				path: issuePath(issue).map(String).join("."),
				message: issue.message,
			})),
		},
	});
};

export default logValidationFailure;
