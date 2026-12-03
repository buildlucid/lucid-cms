import type getAvailability from "../../../../services/ai/features/get-availability.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../../utils/services/types.js";
import { runToolkitService } from "../../utils.js";

export type { AiFeatureAvailability as ToolkitAiFeatureAvailability } from "../../../../services/ai/features/get-availability.js";

export type ToolkitAiAvailabilityResult = NonNullable<
	Awaited<ReturnType<typeof getAvailability>>["data"]
>;

/** Checks feature availability using the last verified connection. */
const availability = (
	context: ServiceContext,
): ServiceResponse<ToolkitAiAvailabilityResult> =>
	runToolkitService({
		handler: async () => {
			const { default: getAvailability } =
				await import("../../../../services/ai/features/get-availability.js");

			return getAvailability(context);
		},
		name: {
			key: "core.toolkit.ai.availability.error.name",
			defaultMessage: "AI Toolkit Error",
		},
		message: {
			key: "core.toolkit.ai.availability.error.message",
			defaultMessage:
				"Lucid toolkit could not check which AI features are available.",
		},
	});

export default availability;
