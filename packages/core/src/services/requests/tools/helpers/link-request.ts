import type { ServiceFn } from "../../../../utils/services/types.js";
import linkReferences from "../../../documents/tools/helpers/link-references.js";
import type { RequestWriteToolProps } from "../types.js";

/** Links a request the agent changed to its chat, within the write transaction. */
const linkRequest: ServiceFn<
	[
		Pick<RequestWriteToolProps, "conversationId" | "toolKey"> & {
			requestId: number;
		},
	],
	undefined
> = (context, props) =>
	linkReferences(context, {
		conversationId: props.conversationId,
		toolKey: props.toolKey,
		reference: { type: "request", requestId: props.requestId },
	});

export default linkRequest;
