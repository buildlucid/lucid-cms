import type { core } from "zod";
import {
	agentConversationResponseSchema,
	agentInputSchema,
} from "../../../schemas/agent.js";
import { brickConfigSchema } from "../../../schemas/collection-bricks.js";
import {
	fieldConfigSchema,
	fieldInputSchema,
} from "../../../schemas/collection-fields.js";
import {
	mediaImagePreviewResponseSchema,
	mediaListItemResponseSchema,
	mediaResponseSchema,
	mediaTranslationsResponseSchema,
} from "../../../schemas/media.js";
import { jsonValueSchema } from "../../../schemas/shared/json-value.js";
import { userDisplaySchema } from "../../../schemas/shared/user-display.js";
import { fieldConditionExpressionSchema } from "../../collection/custom-fields/conditions/schema.js";
import { jobValueSchema } from "../../jobs/payload.js";
import {
	errorResponseSchema,
	paginationResponseSchema,
} from "./response-schemas.js";

/**
 * Names reusable OpenAPI components, including recursive schemas.
 * Keeping names outside Zod metadata lets agent tool and MCP schemas stay inline.
 */
const components = new Map<core.$ZodType, string>([
	[errorResponseSchema, "Error"],
	[paginationResponseSchema, "Pagination"],
	[jsonValueSchema, "JsonValue"],
	[mediaTranslationsResponseSchema, "LocalizedText"],
	[mediaImagePreviewResponseSchema, "MediaImagePreview"],
	[mediaResponseSchema, "Media"],
	[mediaListItemResponseSchema, "MediaListItem"],
	[userDisplaySchema, "UserDisplay"],
	[fieldConfigSchema, "FieldConfig"],
	[brickConfigSchema, "BrickConfig"],
	[agentConversationResponseSchema, "AgentConversation"],
	[agentInputSchema, "AgentInput"],
	[fieldInputSchema, "FieldInput"],
	[fieldConditionExpressionSchema, "FieldConditionExpression"],
	[jobValueSchema, "JobValue"],
]);

export default components;
