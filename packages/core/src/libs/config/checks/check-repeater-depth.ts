import constants from "../../../constants/constants.js";
import { translate } from "../../i18n/index.js";

const checkRepeaterDepth = (
	type: "brick" | "collection",
	typeKey: string,
	repeaterDepth: Record<string, number>,
) => {
	for (const [repeaterKey, depth] of Object.entries(repeaterDepth)) {
		if (depth > constants.fieldBuilder.maxRepeaterDepth) {
			throw new Error(
				translate("server:core.fields.repeater.validation.depth.message", {
					data: {
						type: type,
						typeKey: typeKey,
						repeaterKey: repeaterKey,
						depth: depth,
						maxRepeaterDepth: constants.fieldBuilder.maxRepeaterDepth,
					},
				}),
			);
		}
	}
};

export default checkRepeaterDepth;
