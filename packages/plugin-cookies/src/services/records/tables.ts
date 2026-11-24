import type { RECORDS_TABLE } from "../../constants.js";
import type { DecisionInput } from "../../schema/records.js";

export type ConsentRecordsTables = {
	[RECORDS_TABLE]: {
		event_id: string;
		consent_id: string;
		created_at: string;
		action: DecisionInput["action"];
		/** JSON of the category choices, by key. */
		choices: string;
		/** JSON of the policy the page showed. */
		policy: string;
	};
};
