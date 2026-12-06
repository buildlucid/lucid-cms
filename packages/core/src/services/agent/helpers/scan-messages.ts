import { contextLimits } from "../../../libs/agent/context.js";
import type { LucidAgentMessages } from "../../../libs/db/tables/agent-messages.js";
import type { Select } from "../../../libs/db/types.js";
import { AgentMessagesRepository } from "../../../libs/repositories/index.js";
import type { ServiceFn } from "../../../utils/services/types.js";

/**
 * Visits all saved messages oldest first in batches, including summarized messages. Return true to
 * stop early.
 */
const scanMessages: ServiceFn<
	[
		{
			conversationId: string;
			visit: (message: Select<LucidAgentMessages>) => boolean;
		},
	],
	boolean
> = async (context, input) => {
	const Messages = new AgentMessagesRepository(context.db);
	let after = 0;

	while (true) {
		const page = await Messages.selectAfter({
			conversationId: input.conversationId,
			after,
			limit: contextLimits.historyBatch,
		});
		if (page.error) return page;
		if (page.data.some(input.visit)) return { error: undefined, data: true };

		const last = page.data.at(-1);
		if (!last || page.data.length < contextLimits.historyBatch) {
			return { error: undefined, data: false };
		}
		after = last.position;
	}
};

export default scanMessages;
