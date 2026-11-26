import constants from "../../constants/constants.js";
import { lucidRemoteConnectionsFormatter } from "../../libs/formatters/index.js";
import type { ConnectionStatus } from "../../types/response.js";
import { getUnixTimeSeconds } from "../../utils/helpers/time.js";
import type { ServiceFn } from "../../utils/services/types.js";
import { claimConnectionCheck, resolveEffectiveConnection } from "./storage.js";
import verify from "./verify.js";

const status: ServiceFn<[], ConnectionStatus> = async (context) => {
	const resolved = await resolveEffectiveConnection(context);
	if (resolved.error) return resolved;

	const snapshot = lucidRemoteConnectionsFormatter.formatStatus(
		context,
		resolved.data,
	);
	const now = getUnixTimeSeconds();
	//* Failed checks also count toward the refresh interval.
	const lastChecked =
		snapshot.errorKey === null
			? snapshot.lastVerified
			: (snapshot.lastAttempt ?? snapshot.lastVerified);

	if (
		resolved.data &&
		resolved.data.grant_encrypted !== null &&
		(lastChecked === null ||
			now - lastChecked > constants.connection.statusRecheckIntervalSeconds)
	) {
		const claimed = await claimConnectionCheck(
			context,
			resolved.data.id,
			resolved.data.grant_encrypted,
		);
		if (claimed.error) return claimed;
		if (claimed.data) return verify(context, { connection: resolved.data });
	}

	return {
		error: undefined,
		data: snapshot,
	};
};

export default status;
