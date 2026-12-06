import formatter from "../../../libs/formatters/index.js";
import getActor from "../../../libs/permission/get-actor.js";
import { MediaRepository } from "../../../libs/repositories/index.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import notifyChange from "../notify-change.js";

/** Gives every owned descendant, such as a crop or poster, its parent's visibility and ownership. */
const syncOwnedVisibility: ServiceFn<
	[
		{
			parentId: number;
			public: boolean;
			ownerUserId: number | null;
			isSystem: boolean;
			userId: number | null;
			/** The agent run making the change, for `userId` or the system. */
			agentRunId?: string;
		},
	],
	undefined
> = async (context, data) => {
	const Media = new MediaRepository(context.db);
	const childrenRes = await Media.selectMultiple({
		select: ["id", "public", "owner_user_id", "is_system"],
		where: [{ key: "parent_media_id", operator: "=", value: data.parentId }],
		validation: { enabled: true },
	});
	if (childrenRes.error) return childrenRes;

	const childResults = await Promise.all(
		childrenRes.data.map(async (child) => {
			if (
				formatter.formatBoolean(child.public) !== data.public ||
				child.owner_user_id !== data.ownerUserId ||
				formatter.formatBoolean(child.is_system) !== data.isSystem
			) {
				const updateRes = await Media.updateSingle({
					where: [{ key: "id", operator: "=", value: child.id }],
					data: {
						public: data.public,
						owner_user_id: data.ownerUserId,
						is_system: data.isSystem,
						updated_at: new Date().toISOString(),
						updated_by: data.userId,
					},
					returning: ["id"],
				});
				if (updateRes.error) return updateRes;
			}

			return syncOwnedVisibility(context, {
				parentId: child.id,
				public: data.public,
				userId: data.userId,
				agentRunId: data.agentRunId,
				ownerUserId: data.ownerUserId,
				isSystem: data.isSystem,
			});
		}),
	);
	const failedChild = childResults.find((result) => result.error);
	if (failedChild) return failedChild;

	const changed = await notifyChange(context, {
		change: { type: "updated" },
		ids: childrenRes.data.map((child) => child.id),
		actor: getActor(data),
	});
	if (changed.error) return changed;

	return {
		error: undefined,
		data: undefined,
	};
};

export default syncOwnedVisibility;
