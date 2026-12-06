import z from "zod";
import constants from "../../../../constants/constants.js";
import { keySchema } from "../../../../schemas/shared/key.js";
import { adminCopyInputSchema } from "../../../i18n/index.js";
import { fieldPermissionsSchema } from "../../../permission/schema.js";
import { aiInstructionsSchema } from "../../ai-instructions.js";
import { collectionTableParts } from "../../helpers/table-parts.js";

// TODO: merge with brickConfigSchema from schemas/collection-bricks
const BrickConfigSchema = z.strictObject({
	key: keySchema("brick key", constants.db.maxBuilderKeyLength)
		//* these keys are reserved due to them being used in the table name generation on the same level as the brick key
		.refine((val) => val !== collectionTableParts.versions, {
			message: `Brick key cannot be '${collectionTableParts.versions}'`,
		})
		.refine((val) => val !== collectionTableParts.fields, {
			message: `Brick key cannot be '${collectionTableParts.fields}'`,
		}),
	details: z
		.strictObject({
			label: adminCopyInputSchema,
			description: adminCopyInputSchema.optional(),
		})
		.optional(),
	ai: aiInstructionsSchema.optional(),
	thumbnail: z.string().optional(),
	permissions: fieldPermissionsSchema.optional(),
});

export default BrickConfigSchema;
