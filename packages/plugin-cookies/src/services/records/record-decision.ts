import { copy } from "@lucidcms/core";
import type { ServiceFn } from "@lucidcms/core/types";
import { RECORDS_TABLE } from "../../constants.js";
import { ESSENTIAL_CATEGORY } from "../../constants.js";
import type { DecisionInput } from "../../schema/records.js";
import { readPolicy } from "../policy-token.js";
import type { ConsentRecordsTables } from "./tables.js";

/**
 * Records the displayed policy, including on cached pages. Rejects incomplete category choices and
 * choices inconsistent with the action.
 */
const recordDecision: ServiceFn<[DecisionInput], undefined> = async (
	context,
	input,
) => {
	const policy = readPolicy(context, input.token);
	//* `@lucidclient/cookie-controller` always sends `essential`, even when the policy doesn't declare it
	const keys = new Set([
		ESSENTIAL_CATEGORY,
		...(policy?.categories.map(({ key }) => key) ?? []),
	]);
	const matchesPolicy =
		policy !== null &&
		Object.keys(input.categories).length === keys.size &&
		[...keys].every((key) => {
			//* own keys only, as a key like `constructor` would otherwise read the prototype
			if (!Object.hasOwn(input.categories, key)) return false;

			const consented = input.categories[key];
			if (key === ESSENTIAL_CATEGORY || input.action === "accept") {
				return consented === true;
			}
			if (input.action === "reject") return consented === false;
			return true;
		});

	if (!matchesPolicy) {
		return {
			error: {
				type: "basic",
				status: 400,
				message: copy("server:plugin.cookies.record.invalid"),
			},
			data: undefined,
		};
	}

	const query = context.db.kysely
		.$extendTables<ConsentRecordsTables>()
		.insertInto(RECORDS_TABLE)
		.values({
			event_id: input.eventId,
			consent_id: input.consentId,
			created_at: new Date().toISOString(),
			action: input.action,
			choices: JSON.stringify(input.categories),
			policy: JSON.stringify(policy),
		})
		//* the browser may resend an event, which is recorded once
		.onConflict((conflict) => conflict.column("event_id").doNothing());
	const recorded = await context.db
		.query("cookies.records.insert", () => query)
		.many();
	if (recorded.error) return recorded;

	return { error: undefined, data: undefined };
};

export default recordDecision;
