import type getFeatureAvailability from "../../../../services/ai/features/get-availability.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../../utils/services/types.js";
import { runToolkitService } from "../../utils.js";

export type { AiFeatureAvailability as ToolkitAiFeatureAvailability } from "../../../../services/ai/features/get-availability.js";

export type ToolkitAiGetAvailabilityResult = NonNullable<
	Awaited<ReturnType<typeof getFeatureAvailability>>["data"]
>;

/** Checks feature availability using the last verified connection. */
const getAvailability = (
	context: ServiceContext,
): ServiceResponse<ToolkitAiGetAvailabilityResult> =>
	runToolkitService({
		handler: async () => {
			const { default: getFeatureAvailability } =
				await import("../../../../services/ai/features/get-availability.js");

			return getFeatureAvailability(context);
		},
		name: {
			key: "core.toolkit.ai.get.availability.error.name",
			defaultMessage: "AI Toolkit Error",
		},
		message: {
			key: "core.toolkit.ai.get.availability.error.message",
			defaultMessage:
				"Lucid toolkit could not check which AI features are available.",
		},
	});

export default getAvailability;
