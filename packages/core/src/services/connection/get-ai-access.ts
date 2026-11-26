import constants from "../../constants/constants.js";
import type { LucidRemoteConnections } from "../../libs/db/tables/index.js";
import type { Select } from "../../libs/db/types.js";
import { lucidRemoteConnectionsFormatter } from "../../libs/formatters/index.js";
import { aiAccessFeatureSchema } from "../../libs/lucid-remote/schema/connection.js";
import type { AiAccessFeature } from "../../types/response.js";
import { getUnixTimeSeconds } from "../../utils/helpers/time.js";
import type { ServiceFn } from "../../utils/services/types.js";
import { claimConnectionCheck, resolveEffectiveConnection } from "./storage.js";
import verify from "./verify.js";

/**
 * Returns organisation feature access, refreshing eligible connections when the applicable interval expires.
 * @remarks Missing access allows all known features; Lucid enforces remote access.
 * Refreshes require an encrypted grant and no transaction, using the later attempt or verification time.
 * When requests overlap, one refreshes and the rest use the stored access.
 * Intervals are `statusRecheckIntervalSeconds`, or `aiAccessRefreshCooldownSeconds` for `refresh`.
 * Pass a `connection` row the caller has just read to save reading it again.
 */
const getAiAccess: ServiceFn<
	[
		{
			refresh?: boolean;
			connection?: Select<LucidRemoteConnections>;
		},
	],
	readonly AiAccessFeature[]
> = async (context, data) => {
	const connection = data.connection
		? { error: undefined, data: data.connection }
		: await resolveEffectiveConnection(context);
	if (connection.error) return connection;

	const row = connection.data;
	const lastChecked = Math.max(
		row?.last_attempt_at ?? 0,
		row?.last_verified_at ?? 0,
	);
	const maxAge = data.refresh
		? constants.connection.aiAccessRefreshCooldownSeconds
		: constants.connection.statusRecheckIntervalSeconds;
	const grantEncrypted = row?.grant_encrypted ?? null;
	const due =
		row &&
		grantEncrypted !== null &&
		!context.db.isTransaction &&
		getUnixTimeSeconds() - lastChecked >= maxAge;
	const claimed = due
		? await claimConnectionCheck(context, row.id, grantEncrypted)
		: undefined;
	if (claimed?.error) return claimed;

	const status =
		due && claimed?.data
			? await verify(context, { connection: row })
			: {
					error: undefined,
					data: lucidRemoteConnectionsFormatter.formatStatus(context, row),
				};
	if (status.error) return status;

	return {
		error: undefined,
		data: status.data.ai?.features ?? aiAccessFeatureSchema.options,
	};
};

export default getAiAccess;
