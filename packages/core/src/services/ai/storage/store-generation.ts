import constants from "../../../constants/constants.js";
import type { AiGenerationStatus } from "../../../libs/db/tables/index.js";
import logger from "../../../libs/logger/index.js";
import type { CmsAiGenerateCompletedData } from "../../../libs/lucid-remote/schema/ai.js";
import { AiGenerationsRepository } from "../../../libs/repositories/index.js";
import type { AiUsageSessionType } from "../../../types/response.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import getRequestDurationMs from "../helpers/get-request-duration-ms.js";

/**
 * Records a completed generation once. `usageOnly` stores usage without the output.
 * @remarks Re-inserts the usage after the outer transaction settles, since Lucid charges even if the
 * transaction or a savepoint rolls back.
 */
const storeGeneration: ServiceFn<
	[
		{
			lucidRemoteConnectionId: number;
			userId: number | null;
			/** Without an id, the request is its own session. */
			session: { type: AiUsageSessionType; id?: string };
			/** Toolkit usage source. */
			source?: string;
			usageOnly?: boolean;
			response: CmsAiGenerateCompletedData;
			requestStartedAt: number;
			status?: AiGenerationStatus;
			errorMessage?: string | null;
		},
	],
	undefined
> = async (context, props) => {
	const AiGenerations = new AiGenerationsRepository(context.db);
	const data = {
		request_id: props.response.requestId,
		feature_key: props.response.feature.key,
		feature_version: props.response.feature.version,
		user_id: props.userId,
		lucid_remote_connection_id: props.lucidRemoteConnectionId,
		source: props.source ?? null,
		session_type: props.session.type,
		session_id: props.session.id ?? props.response.requestId,
		output: props.usageOnly ? null : props.response.output,
		provider_request_id: props.response.usage.providerRequestId ?? null,
		usage: props.response.usage,
		model: props.response.usage.model,
		credits: Number(props.response.usage.cost.creditsCharged),
		input_tokens: props.response.usage.tokens.input.total,
		output_tokens: props.response.usage.tokens.output.total,
		total_tokens: props.response.usage.tokens.total,
		duration_ms: getRequestDurationMs(props.requestStartedAt),
		status: props.status ?? "success",
		error_message: props.errorMessage ?? null,
	};

	const createRes = await AiGenerations.createIfRequestAbsent({ data });
	if (createRes.error) return createRes;

	if (context.db.isTransaction) {
		const { rootTransaction, outsideTransaction } = context.db;
		const Committed = new AiGenerationsRepository(outsideTransaction);
		const restore = async () => {
			const restored = await Committed.createIfRequestAbsent({ data });
			if (restored.error) {
				logger.warn({
					message: "An AI generation's usage couldn't be recorded again",
					scope: constants.logScopes.ai,
					data: { requestId: data.request_id },
				});
			}
		};
		await rootTransaction.afterCommit(restore);
		rootTransaction.afterRollback(restore);
	}

	return {
		error: undefined,
		data: undefined,
	};
};

export default storeGeneration;
