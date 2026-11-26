import { getUnixTimeSeconds } from "../../../utils/helpers/time.js";
import type { ServiceContext } from "../../../utils/services/types.js";
import { persistConnectionGrantState } from "../storage.js";

/** Clears a rejected grant while retaining its reusable client registration. With `whileGrant`, only while that grant is stored. */
const markConnectionRevoked = (
	context: ServiceContext,
	rowId: number,
	whileGrant?: string | null,
) =>
	persistConnectionGrantState(
		context,
		rowId,
		null,
		{
			status: "revoked",
			lastAttempt: getUnixTimeSeconds(),
			errorKey: "connection_revoked",
		},
		whileGrant,
	);

export default markConnectionRevoked;
