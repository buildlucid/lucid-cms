import getAgentRequest from "../../libs/lucid-remote/services/get-agent-request/index.js";
import { AiGenerationsRepository } from "../../libs/repositories/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import { parseStoredTimestamp } from "../ai/helpers/date-helpers.js";
import handleRemoteError from "../connection/helpers/handle-remote-error.js";
import getAccessToken from "../connection/token-manager.js";
import storeFailedUsage from "./helpers/store-failed-usage.js";
import storeUsage from "./helpers/store-usage.js";

const batchSize = 50;
const minimumAgeMs = 2 * 60_000;
const missingRequestAgeMs = 20 * 60_000;

/**
 * Recover a failed stream immediately or scan older requests after disconnects.
 * `errorMessage` is the failure the caller saw, kept when the request settles
 * as uncharged so usage shows why it failed.
 */
const reconcileUsage: ServiceFn<
	[{ requestId?: string; errorMessage?: string }?],
	number
> = async (context, input) => {
	const token = await getAccessToken(context, {});
	if (token.error) {
		if (token.error.key === "connection_not_connected") {
			return { error: undefined, data: 0 };
		}

		return token;
	}

	const AiGenerations = new AiGenerationsRepository(context.db);

	const pending = await AiGenerations.pendingAgentUsage({
		connectionId: token.data.lucidRemoteConnectionId,
		before: input?.requestId
			? undefined
			: new Date(Date.now() - minimumAgeMs).toISOString(),
		requestId: input?.requestId,
		limit: input?.requestId ? 1 : batchSize,
	});
	if (pending.error) return pending;

	let settled = 0;

	for (const row of pending.data ?? []) {
		//* settle usage for deleted runs to avoid starving later rows
		if (row.lucid_remote_connection_id === null) continue;

		const response = await getAgentRequest(context, {
			accessToken: token.data.accessToken,
			requestId: row.request_id,
			signal: AbortSignal.timeout(10_000),
		});
		if (response.error) {
			await handleRemoteError(
				context,
				response.error,
				token.data.grantEncrypted,
			);
		}
		if (response.error && response.error.status !== 404) return response;

		const ageMs = Date.now() - parseStoredTimestamp(row.created_at).getTime();

		if (response.error?.status === 404 && ageMs < missingRequestAgeMs) continue;

		//* unreadable responses are left for a later scan
		const remote = response.data;
		if (remote === null) continue;

		const request = {
			requestId: row.request_id,
			featureKey: row.feature_key,
			runId: row.agent_run_id,
			conversationId: row.session_id,
			userId: row.user_id,
			connectionId: row.lucid_remote_connection_id,
		};
		const usage = remote?.usage;

		if (usage) {
			const stored = await storeUsage(context, {
				...request,
				usage,
				durationMs: null,
			});
			if (stored.error) return stored;

			settled++;
			continue;
		}
		//* failed and canceled turns were never charged. "cancelled" is the Lucid API's spelling
		const uncharged =
			remote?.status === "failed" || remote?.status === "cancelled";
		if (response.error?.status !== 404 && !uncharged) continue;

		const failed = await storeFailedUsage(context, {
			...request,
			errorMessage:
				input?.errorMessage ??
				context.translate(
					response.error
						? "server:agent.usage.missing"
						: "server:agent.usage.uncharged",
				),
		});
		if (failed.error) return failed;

		settled++;
	}

	return { error: undefined, data: settled };
};

export default reconcileUsage;
