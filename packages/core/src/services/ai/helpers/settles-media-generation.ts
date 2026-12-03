import type { LucidErrorData } from "../../../types/errors.js";

const settledKeys = new Set([
	"cms_ai_generation_request_not_found",
	"cms_ai_generated_media_not_found",
	"failed_to_store_cms_ai_generated_media",
	"cms_ai_generation_option_not_supported",
	"cms_ai_model_unavailable",
	"ai_content_blocked",
	"ai_access_restricted",
	"ai_feature_disabled",
]);

/** Identifies terminal generation errors so callers can record failure and stop polling. */
const settlesMediaGeneration = (error: Pick<LucidErrorData, "key">) =>
	!!error.key &&
	(error.key.startsWith("ai_provider_") || settledKeys.has(error.key));

export default settlesMediaGeneration;
