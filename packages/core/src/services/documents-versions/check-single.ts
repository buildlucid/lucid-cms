import executeHooks from "../../libs/hooks/execute-hooks.js";
import getActor from "../../libs/permission/get-actor.js";
import type { BrickInputSchema } from "../../schemas/collection-bricks.js";
import type { FieldInputSchema } from "../../schemas/collection-fields.js";
import type { LucidUser } from "../../types/hono.js";
import type { ServiceFn } from "../../utils/services/types.js";
import checkDuplicateOrder from "../documents-bricks/checks/check-duplicate-order.js";
import checkValidateBricksFields from "../documents-bricks/checks/check-validate-bricks-fields.js";
import filterChangedDraftFields from "./helpers/filter-changed-fields.js";
import getUpdateContext from "./helpers/get-update-context.js";

const checkSingle: ServiceFn<
	[
		{
			collectionKey: string;
			userId: number | null;
			authUser?: LucidUser;
			documentId: number;
			versionId: number;
			bricks?: Array<BrickInputSchema>;
			fields?: Array<FieldInputSchema>;
		},
	],
	{
		bricks: Array<BrickInputSchema>;
		fields: Array<FieldInputSchema>;
	}
> = async (context, data) => {
	const updateContextRes = await getUpdateContext(context, {
		collectionKey: data.collectionKey,
		documentId: data.documentId,
		versionId: data.versionId,
		authUser: data.authUser,
		purpose: "draft",
	});
	if (updateContextRes.error) return updateContextRes;

	const hookResponse = await executeHooks(
		context,
		{
			service: "documents",
			event: "beforeUpsert",
			config: context.config,
			collectionInstance: updateContextRes.data.collection,
		},
		{
			meta: {
				collection: updateContextRes.data.collection,
				collectionKey: data.collectionKey,
				actor: getActor(data),
				collectionTableNames: updateContextRes.data.tableNames,
				request: updateContextRes.data.request,
				execution: {
					mode: "check",
					action: "update",
					willPersist: false,
					origin: { type: "standard" },
				},
			},
			data: {
				documentId: data.documentId,
				versionId: data.versionId,
				versionType: updateContextRes.data.versionType,
				bricks: data.bricks,
				fields: data.fields,
			},
		},
	);
	if (hookResponse.error) return hookResponse;

	const bricks = hookResponse.data.bricks ?? [];
	const fields = hookResponse.data.fields ?? [];

	const checkBrickOrderRes = checkDuplicateOrder(bricks);
	if (checkBrickOrderRes.error) return checkBrickOrderRes;

	const checkValidateRes = await checkValidateBricksFields(context, {
		existingVersion: { id: data.versionId, documentId: data.documentId },
		collection: updateContextRes.data.collection,
		bricks,
		fields,
		authUser: data.authUser,
		//* locale-limited proposals can't change other locales, so only their own are checked
		locales: updateContextRes.data.request?.locales,
	});
	if (checkValidateRes.error) return checkValidateRes;

	return {
		error: undefined,
		data: filterChangedDraftFields({
			originalBricks: data.bricks,
			originalFields: data.fields,
			transformedBricks: bricks,
			transformedFields: fields,
		}),
	};
};

export default checkSingle;
