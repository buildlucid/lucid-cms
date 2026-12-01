import { type RawBuilder, type SqlBool, sql } from "kysely";
import type { GetMultipleQueryParams } from "../../schemas/media.js";
import type { MediaOwnership } from "../../types/response.js";
import type { MediaListAccess } from "../../utils/media/media-access.js";
import type { LucidDatabase } from "../db/client/index.js";
import queryBuilder from "../db/query-builder/index.js";
import { mediaTable } from "../db/tables/media.js";
import { activeMediaCropSelect } from "./helpers/media-selects.js";
import StaticRepository from "./parents/static-repository.js";
import type { QueryProps } from "./types.js";

const ownershipConditions: Record<
	MediaOwnership["type"],
	RawBuilder<SqlBool>
> = {
	library: sql<SqlBool>`(lucid_media.owner_user_id is null and not lucid_media.is_system)`,
	user: sql<SqlBool>`lucid_media.owner_user_id is not null`,
	system: sql<SqlBool>`lucid_media.is_system`,
};

export default class MediaRepository extends StaticRepository<"lucid_media"> {
	constructor(db: LucidDatabase) {
		super(db, mediaTable);
	}

	// ----------------------------------------
	// queries
	async sumFileSize() {
		const query = this.db
			.selectFrom("lucid_media")
			.select(sql<string | number>`COALESCE(SUM(file_size), 0)`.as("total"));

		const exec = await this.executeQuery(
			() =>
				query.executeTakeFirst() as Promise<
					{ total: string | number | null } | undefined
				>,
			{
				method: "sumFileSize",
			},
		);
		if (exec.response.error) return exec.response;

		return {
			error: undefined,
			data: Number(exec.response.data?.total ?? 0),
		};
	}

	/** Resolves a requested source or crop key to its current active presentation. */
	async selectSingleActivePresentationByKey(props: { key: string }) {
		const query = this.db
			.selectFrom("lucid_media as requested")
			.innerJoin("lucid_media as source", (join) =>
				join.on((eb) =>
					eb.or([
						eb.and([
							eb("requested.relation_type", "=", "crop"),
							eb("source.id", "=", eb.ref("requested.parent_media_id")),
						]),
						eb.and([
							eb.or([
								eb("requested.relation_type", "is", null),
								eb("requested.relation_type", "=", "poster"),
							]),
							eb("source.id", "=", eb.ref("requested.id")),
						]),
					]),
				),
			)
			.leftJoin("lucid_media as active_crop", (join) =>
				join
					.onRef("active_crop.parent_media_id", "=", "source.id")
					.on("active_crop.relation_type", "=", "crop")
					.on(
						"active_crop.is_deleted",
						"=",
						this.dbAdapter.getDefault("boolean", "false"),
					),
			)
			//* a poster, and its crop, are in the bin with the video they belong to
			.leftJoin("lucid_media as parent", "parent.id", "source.parent_media_id")
			.select([
				"source.type as source_type",
				"parent.is_deleted as parent_is_deleted",
				"source.uid as source_uid",
				"source.key as source_key",
				"source.status as source_status",
				"source.storage_adapter_key as source_storage_adapter_key",
				"source.storage_adapter_data as source_storage_adapter_data",
				"source.public as source_public",
				"source.owner_user_id as source_owner_user_id",
				"source.is_system as source_is_system",
				"source.is_deleted as source_is_deleted",
				"source.mime_type as source_mime_type",
				"source.file_name as source_file_name",
				"source.file_extension as source_file_extension",
				"source.width as source_width",
				"source.height as source_height",
				"source.duration as source_duration",
				"source.focal_x as source_focal_x",
				"source.focal_y as source_focal_y",
				"source.hdr as source_hdr",
				"active_crop.id as active_crop_id",
				"active_crop.type as active_crop_type",
				"active_crop.uid as active_crop_uid",
				"active_crop.key as active_crop_key",
				"active_crop.status as active_crop_status",
				"active_crop.storage_adapter_key as active_crop_storage_adapter_key",
				"active_crop.storage_adapter_data as active_crop_storage_adapter_data",
				"active_crop.public as active_crop_public",
				"active_crop.mime_type as active_crop_mime_type",
				"active_crop.file_name as active_crop_file_name",
				"active_crop.file_extension as active_crop_file_extension",
				"active_crop.width as active_crop_width",
				"active_crop.height as active_crop_height",
				"active_crop.duration as active_crop_duration",
				"active_crop.focal_x as active_crop_focal_x",
				"active_crop.focal_y as active_crop_focal_y",
				"active_crop.hdr as active_crop_hdr",
			])
			.where("requested.key", "=", props.key)
			.limit(1);

		const exec = await this.executeQuery(
			async () => {
				const result = await query.executeTakeFirst();
				if (!result) return undefined;

				return {
					type: result.active_crop_type ?? result.source_type,
					uid: result.active_crop_uid ?? result.source_uid,
					key: result.active_crop_key ?? result.source_key,
					status: result.active_crop_status ?? result.source_status,
					storage_adapter_key:
						result.active_crop_storage_adapter_key ??
						result.source_storage_adapter_key,
					storage_adapter_data:
						result.active_crop_id !== null
							? result.active_crop_storage_adapter_data
							: result.source_storage_adapter_data,
					public: result.active_crop_public ?? result.source_public,
					owner_user_id: result.source_owner_user_id,
					is_system: result.source_is_system,
					is_deleted: result.parent_is_deleted ?? result.source_is_deleted,
					mime_type: result.active_crop_mime_type ?? result.source_mime_type,
					file_name:
						result.active_crop_id !== null
							? result.active_crop_file_name
							: result.source_file_name,
					file_extension:
						result.active_crop_file_extension ?? result.source_file_extension,
					width: result.active_crop_width ?? result.source_width,
					height: result.active_crop_height ?? result.source_height,
					duration: result.active_crop_duration ?? result.source_duration,
					focal_x: result.active_crop_focal_x ?? result.source_focal_x,
					focal_y: result.active_crop_focal_y ?? result.source_focal_y,
					hdr:
						result.active_crop_id !== null
							? result.active_crop_hdr
							: result.source_hdr,
				};
			},
			{
				method: "selectSingleActivePresentationByKey",
			},
		);
		if (exec.response.error) return exec.response;

		return exec.response;
	}

	/** How many media files each storage adapter holds. */
	async countByStorageAdapter() {
		const query = this.db
			.selectFrom("lucid_media")
			.select((eb) => [
				"storage_adapter_key",
				eb.fn.countAll<number>().as("count"),
			])
			.groupBy("storage_adapter_key");

		const exec = await this.executeQuery(() => query.execute(), {
			method: "countByStorageAdapter",
		});
		return exec.response;
	}

	/** Files still processing with these storage adapters, the ones checked longest ago first. */
	async selectProcessingBatch(props: { adapterKeys: string[]; limit: number }) {
		const query = this.db
			.selectFrom("lucid_media")
			.select(["key", "storage_adapter_key"])
			.where("status", "=", "processing")
			.where("storage_adapter_key", "in", props.adapterKeys)
			.orderBy(sql`COALESCE(status_checked_at, stored_at)`)
			.limit(props.limit);

		const exec = await this.executeQuery(() => query.execute(), {
			method: "selectProcessingBatch",
		});
		return exec.response;
	}

	/** Whether any file is still processing with one of these storage adapters, such as an encoding video. */
	async hasProcessing(props: { adapterKeys: string[] }) {
		if (props.adapterKeys.length === 0) {
			return { error: undefined, data: false };
		}

		const query = this.db
			.selectFrom("lucid_media")
			.select("id")
			.where("status", "=", "processing")
			.where("storage_adapter_key", "in", props.adapterKeys)
			.limit(1);

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "hasProcessing",
		});
		if (exec.response.error) return exec.response;

		return { error: undefined, data: exec.response.data !== undefined };
	}

	/**
	 * Locks media until commit to serialize file replacements and deletion. SQLite serializes write
	 * transactions without row locks.
	 */
	async lockForUpdate(props: { id: number }) {
		if (!this.dbAdapter.supports("sharedRowLocks")) {
			return { error: undefined, data: undefined };
		}

		const query = this.db
			.selectFrom("lucid_media")
			.select("id")
			.where("id", "=", props.id)
			.forUpdate();

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "lockForUpdate",
		});
		if (exec.response.error) return exec.response;

		return { error: undefined, data: undefined };
	}

	/**
	 * Reads what `/cdn` serves for a media uid: its current file, who may see it and whether its
	 * library item is in the bin. Crops and posters follow their parent, as a deactivated crop is
	 * in the bin itself but keeps its URL working.
	 */
	async selectSingleStreamAccessByUid(props: { uid: string }) {
		const query = this.db
			.selectFrom("lucid_media as requested")
			.leftJoin(
				"lucid_media as parent",
				"parent.id",
				"requested.parent_media_id",
			)
			//* a poster's crop belongs to the video the poster belongs to
			.leftJoin(
				"lucid_media as grandparent",
				"grandparent.id",
				"parent.parent_media_id",
			)
			.select([
				"requested.id",
				"requested.key",
				"requested.uid",
				"requested.type",
				"requested.mime_type",
				"requested.file_name",
				"requested.file_extension",
				"requested.width",
				"requested.height",
				"requested.duration",
				"requested.storage_adapter_key",
				"requested.storage_adapter_data",
				"requested.focal_x",
				"requested.focal_y",
				"requested.hdr",
				"requested.public",
				"requested.owner_user_id",
				"requested.is_system",
				"requested.parent_media_id",
				"requested.is_deleted",
				"parent.is_deleted as parent_is_deleted",
				"parent.parent_media_id as grandparent_media_id",
				"grandparent.is_deleted as grandparent_is_deleted",
			])
			.where("requested.uid", "=", props.uid)
			.limit(1);

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "selectSingleStreamAccessByUid",
		});
		return exec.response;
	}

	async selectSingleById<V extends boolean = false>(
		props: QueryProps<
			V,
			{
				id: number;
				includeOwned?: boolean;
			}
		>,
	) {
		const query = this.db
			.selectFrom("lucid_media")
			.select((eb) => [
				"id",
				"key",
				"status",
				"storage_adapter_key",
				"uid",
				"storage_adapter_data",
				"folder_id",
				"parent_media_id",
				"relation_type",
				"e_tag",
				"origin",
				"type",
				"mime_type",
				"file_extension",
				"file_name",
				"file_size",
				"width",
				"height",
				"duration",
				"focal_x",
				"focal_y",
				"crop_x",
				"crop_y",
				"crop_width",
				"crop_height",
				"crop_rotation",
				"crop_skew_x",
				"crop_skew_y",
				"created_at",
				"updated_at",
				"blur_hash",
				"average_color",
				"base64",
				"is_dark",
				"is_light",
				"hdr",
				"is_deleted",
				"is_deleted_at",
				"deleted_by",
				"public",
				"owner_user_id",
				"is_system",
				this.database.fn
					.jsonArrayFrom(
						eb
							.selectFrom("lucid_media as poster")
							.select([
								"poster.id",
								"poster.key",
								"poster.status",
								"poster.storage_adapter_key",
								"poster.uid",
								"poster.storage_adapter_data",
								"poster.public",
								"poster.origin",
								"poster.type",
								"poster.mime_type",
								"poster.file_extension",
								"poster.file_name",
								"poster.file_size",
								"poster.width",
								"poster.height",
								"poster.focal_x",
								"poster.focal_y",
								"poster.crop_x",
								"poster.crop_y",
								"poster.crop_width",
								"poster.crop_height",
								"poster.crop_rotation",
								"poster.crop_skew_x",
								"poster.crop_skew_y",
								"poster.blur_hash",
								"poster.average_color",
								"poster.base64",
								"poster.is_dark",
								"poster.is_light",
								"poster.hdr",
								this.database.fn
									.jsonArrayFrom(
										eb
											.selectFrom("lucid_media_translations")
											.select([
												"lucid_media_translations.title",
												"lucid_media_translations.alt",
												"lucid_media_translations.description",
												"lucid_media_translations.summary",
												"lucid_media_translations.locale_code",
											])
											.whereRef(
												"lucid_media_translations.media_id",
												"=",
												sql.ref("poster.id"),
											),
									)
									.as("translations"),
								this.database.fn
									.jsonArrayFrom(
										eb
											.selectFrom("lucid_media as poster_crop")
											.select([
												"poster_crop.id",
												"poster_crop.key",
												"poster_crop.status",
												"poster_crop.storage_adapter_key",
												"poster_crop.uid",
												"poster_crop.storage_adapter_data",
												"poster_crop.public",
												"poster_crop.origin",
												"poster_crop.type",
												"poster_crop.mime_type",
												"poster_crop.file_extension",
												"poster_crop.file_name",
												"poster_crop.file_size",
												"poster_crop.width",
												"poster_crop.height",
												"poster_crop.focal_x",
												"poster_crop.focal_y",
												"poster_crop.crop_x",
												"poster_crop.crop_y",
												"poster_crop.crop_width",
												"poster_crop.crop_height",
												"poster_crop.crop_rotation",
												"poster_crop.crop_skew_x",
												"poster_crop.crop_skew_y",
												"poster_crop.blur_hash",
												"poster_crop.average_color",
												"poster_crop.base64",
												"poster_crop.is_dark",
												"poster_crop.is_light",
												"poster_crop.hdr",
											])
											.where(
												"poster_crop.parent_media_id",
												"=",
												sql.ref<number>("poster.id"),
											)
											.where("poster_crop.relation_type", "=", "crop")
											.where(
												"poster_crop.is_deleted",
												"=",
												this.dbAdapter.getDefault("boolean", "false"),
											),
									)
									.as("crop"),
							])
							.whereRef("poster.parent_media_id", "=", "lucid_media.id")
							.where("poster.relation_type", "=", "poster")
							.where(
								"poster.is_deleted",
								"=",
								this.dbAdapter.getDefault("boolean", "false"),
							),
					)
					.as("poster"),
				this.database.fn
					.jsonArrayFrom(
						eb
							.selectFrom("lucid_media as crop")
							.select([
								"crop.id",
								"crop.key",
								"crop.status",
								"crop.storage_adapter_key",
								"crop.uid",
								"crop.storage_adapter_data",
								"crop.public",
								"crop.origin",
								"crop.type",
								"crop.mime_type",
								"crop.file_extension",
								"crop.file_name",
								"crop.file_size",
								"crop.width",
								"crop.height",
								"crop.focal_x",
								"crop.focal_y",
								"crop.crop_x",
								"crop.crop_y",
								"crop.crop_width",
								"crop.crop_height",
								"crop.crop_rotation",
								"crop.crop_skew_x",
								"crop.crop_skew_y",
								"crop.blur_hash",
								"crop.average_color",
								"crop.base64",
								"crop.is_dark",
								"crop.is_light",
								"crop.hdr",
							])
							.whereRef("crop.parent_media_id", "=", "lucid_media.id")
							.where("crop.relation_type", "=", "crop")
							.where(
								"crop.is_deleted",
								"=",
								this.dbAdapter.getDefault("boolean", "false"),
							),
					)
					.as("crop"),
				this.database.fn
					.jsonArrayFrom(
						eb
							.selectFrom("lucid_media_translations")
							.select([
								"lucid_media_translations.title",
								"lucid_media_translations.alt",
								"lucid_media_translations.description",
								"lucid_media_translations.summary",
								"lucid_media_translations.transcript",
								"lucid_media_translations.locale_code",
							])
							.whereRef(
								"lucid_media_translations.media_id",
								"=",
								"lucid_media.id",
							),
					)
					.as("translations"),
			])
			.where("id", "=", props.id)
			.$if(props.includeOwned !== true, (qb) =>
				qb.where("parent_media_id", "is", null),
			);

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "selectSingleById",
		});
		if (exec.response.error) return exec.response;

		return this.validateResponse(exec, {
			...props.validation,
			mode: "single",
			select: [
				"id",
				"key",
				"status",
				"storage_adapter_key",
				"uid",
				"storage_adapter_data",
				"folder_id",
				"parent_media_id",
				"relation_type",
				"e_tag",
				"origin",
				"type",
				"mime_type",
				"file_extension",
				"file_name",
				"file_size",
				"width",
				"height",
				"duration",
				"focal_x",
				"focal_y",
				"crop_x",
				"crop_y",
				"crop_width",
				"crop_height",
				"crop_rotation",
				"crop_skew_x",
				"crop_skew_y",
				"created_at",
				"updated_at",
				"blur_hash",
				"average_color",
				"base64",
				"is_dark",
				"is_light",
				"hdr",
				"is_deleted",
				"is_deleted_at",
				"deleted_by",
				"translations",
				"public",
				"owner_user_id",
				"is_system",
				"poster",
				"crop",
			],
		});
	}
	/** Fetches existing media references and their active owned derivatives in one query. */
	async selectMultipleByIds<V extends boolean = false>(
		props: QueryProps<
			V,
			{
				ids: number[];
				/** Leaves out media this access level can't read. */
				access?: MediaListAccess;
			}
		>,
	) {
		const accessCondition = props.access
			? this.#accessCondition(props.access)
			: undefined;
		const selected = this.db
			.selectFrom("lucid_media")
			.select((eb) => [
				"id",
				"key",
				"uid",
				"status",
				"storage_adapter_key",
				"storage_adapter_data",
				"folder_id",
				"parent_media_id",
				"relation_type",
				"e_tag",
				"origin",
				"type",
				"mime_type",
				"file_extension",
				"file_name",
				"file_size",
				"width",
				"height",
				"duration",
				"focal_x",
				"focal_y",
				"crop_x",
				"crop_y",
				"crop_width",
				"crop_height",
				"crop_rotation",
				"crop_skew_x",
				"crop_skew_y",
				"created_at",
				"updated_at",
				"blur_hash",
				"average_color",
				"base64",
				"is_dark",
				"is_light",
				"hdr",
				"is_deleted",
				"is_deleted_at",
				"deleted_by",
				"public",
				"owner_user_id",
				"is_system",
				this.database.fn
					.jsonArrayFrom(
						eb
							.selectFrom("lucid_media as poster")
							.select([
								"poster.id",
								"poster.key",
								"poster.status",
								"poster.storage_adapter_key",
								"poster.uid",
								"poster.storage_adapter_data",
								"poster.public",
								"poster.origin",
								"poster.type",
								"poster.mime_type",
								"poster.file_extension",
								"poster.file_name",
								"poster.file_size",
								"poster.width",
								"poster.height",
								"poster.focal_x",
								"poster.focal_y",
								"poster.crop_x",
								"poster.crop_y",
								"poster.crop_width",
								"poster.crop_height",
								"poster.crop_rotation",
								"poster.crop_skew_x",
								"poster.crop_skew_y",
								"poster.blur_hash",
								"poster.average_color",
								"poster.base64",
								"poster.is_dark",
								"poster.is_light",
								"poster.hdr",
								this.database.fn
									.jsonArrayFrom(
										eb
											.selectFrom("lucid_media_translations")
											.select([
												"lucid_media_translations.title",
												"lucid_media_translations.alt",
												"lucid_media_translations.description",
												"lucid_media_translations.summary",
												"lucid_media_translations.locale_code",
											])
											.whereRef(
												"lucid_media_translations.media_id",
												"=",
												sql.ref("poster.id"),
											),
									)
									.as("translations"),
								this.database.fn
									.jsonArrayFrom(
										eb
											.selectFrom("lucid_media as poster_crop")
											.select([
												"poster_crop.id",
												"poster_crop.key",
												"poster_crop.status",
												"poster_crop.storage_adapter_key",
												"poster_crop.uid",
												"poster_crop.storage_adapter_data",
												"poster_crop.public",
												"poster_crop.origin",
												"poster_crop.type",
												"poster_crop.mime_type",
												"poster_crop.file_extension",
												"poster_crop.file_name",
												"poster_crop.file_size",
												"poster_crop.width",
												"poster_crop.height",
												"poster_crop.focal_x",
												"poster_crop.focal_y",
												"poster_crop.crop_x",
												"poster_crop.crop_y",
												"poster_crop.crop_width",
												"poster_crop.crop_height",
												"poster_crop.crop_rotation",
												"poster_crop.crop_skew_x",
												"poster_crop.crop_skew_y",
												"poster_crop.blur_hash",
												"poster_crop.average_color",
												"poster_crop.base64",
												"poster_crop.is_dark",
												"poster_crop.is_light",
												"poster_crop.hdr",
											])
											.where(
												"poster_crop.parent_media_id",
												"=",
												sql.ref<number>("poster.id"),
											)
											.where("poster_crop.relation_type", "=", "crop")
											.where(
												"poster_crop.is_deleted",
												"=",
												this.dbAdapter.getDefault("boolean", "false"),
											),
									)
									.as("crop"),
							])
							.whereRef("poster.parent_media_id", "=", "lucid_media.id")
							.where("poster.relation_type", "=", "poster")
							.where(
								"poster.is_deleted",
								"=",
								this.dbAdapter.getDefault("boolean", "false"),
							),
					)
					.as("poster"),
				this.database.fn
					.jsonArrayFrom(
						eb
							.selectFrom("lucid_media as crop")
							.select([
								"crop.id",
								"crop.key",
								"crop.status",
								"crop.storage_adapter_key",
								"crop.uid",
								"crop.storage_adapter_data",
								"crop.public",
								"crop.origin",
								"crop.type",
								"crop.mime_type",
								"crop.file_extension",
								"crop.file_name",
								"crop.file_size",
								"crop.width",
								"crop.height",
								"crop.focal_x",
								"crop.focal_y",
								"crop.crop_x",
								"crop.crop_y",
								"crop.crop_width",
								"crop.crop_height",
								"crop.crop_rotation",
								"crop.crop_skew_x",
								"crop.crop_skew_y",
								"crop.blur_hash",
								"crop.average_color",
								"crop.base64",
								"crop.is_dark",
								"crop.is_light",
								"crop.hdr",
							])
							.whereRef("crop.parent_media_id", "=", "lucid_media.id")
							.where("crop.relation_type", "=", "crop")
							.where(
								"crop.is_deleted",
								"=",
								this.dbAdapter.getDefault("boolean", "false"),
							),
					)
					.as("crop"),
				this.database.fn
					.jsonArrayFrom(
						eb
							.selectFrom("lucid_media_translations")
							.select([
								"lucid_media_translations.title",
								"lucid_media_translations.alt",
								"lucid_media_translations.description",
								"lucid_media_translations.summary",
								"lucid_media_translations.transcript",
								"lucid_media_translations.locale_code",
							])
							.whereRef(
								"lucid_media_translations.media_id",
								"=",
								"lucid_media.id",
							),
					)
					.as("translations"),
			])
			.where("id", "in", props.ids)
			.where("is_deleted", "=", this.dbAdapter.getDefault("boolean", "false"))
			.where("parent_media_id", "is", null);
		const query = accessCondition ? selected.where(accessCondition) : selected;

		const exec = await this.executeQuery(() => query.execute(), {
			method: "selectMultipleByIds",
		});
		if (exec.response.error) return exec.response;

		return this.validateResponse(exec, {
			...props.validation,
			mode: "multiple",
			select: [
				"id",
				"key",
				"uid",
				"status",
				"storage_adapter_key",
				"storage_adapter_data",
				"folder_id",
				"parent_media_id",
				"relation_type",
				"e_tag",
				"origin",
				"type",
				"mime_type",
				"file_extension",
				"file_name",
				"file_size",
				"width",
				"height",
				"duration",
				"focal_x",
				"focal_y",
				"crop_x",
				"crop_y",
				"crop_width",
				"crop_height",
				"crop_rotation",
				"crop_skew_x",
				"crop_skew_y",
				"created_at",
				"updated_at",
				"blur_hash",
				"average_color",
				"base64",
				"is_dark",
				"is_light",
				"hdr",
				"is_deleted",
				"is_deleted_at",
				"deleted_by",
				"translations",
				"public",
				"owner_user_id",
				"is_system",
				"poster",
				"crop",
			],
		});
	}
	async selectMultipleValidationData<V extends boolean = false>(
		props: QueryProps<
			V,
			{
				ids: number[];
			}
		>,
	) {
		const query = this.db
			.selectFrom("lucid_media")
			.select([
				"id",
				"file_extension",
				"width",
				"height",
				"type",
				"owner_user_id",
				"is_system",
				"created_by",
			])
			.where("id", "in", props.ids)
			.where("parent_media_id", "is", null);

		const exec = await this.executeQuery(() => query.execute(), {
			method: "selectMultipleValidationData",
		});
		if (exec.response.error) return exec.response;

		return this.validateResponse(exec, {
			...props.validation,
			mode: "multiple",
			select: [
				"id",
				"file_extension",
				"width",
				"height",
				"type",
				"owner_user_id",
				"is_system",
				"created_by",
			],
		});
	}

	async selectMultipleIdsByFolderIds<V extends boolean = false>(
		props: QueryProps<
			V,
			{
				folderIds: number[];
			}
		>,
	) {
		const query = this.db
			.selectFrom("lucid_media")
			.select(["id"])
			.where("folder_id", "in", props.folderIds);

		const exec = await this.executeQuery(() => query.execute(), {
			method: "selectMultipleIdsByFolderIds",
		});
		if (exec.response.error) return exec.response;

		return this.validateResponse(exec, {
			...props.validation,
			mode: "multiple",
			schema: this.config.schema.pick({
				id: true,
			}),
			select: ["id"],
		});
	}
	async selectMultipleFilteredFixed<V extends boolean = false>(
		props: QueryProps<
			V,
			{
				queryParams: GetMultipleQueryParams;
				access: MediaListAccess;
			}
		>,
	) {
		//* library media unless the ownership filter asks for more
		const conditions = [
			this.#accessCondition(props.access),
			props.queryParams.filter?.ownership === undefined
				? ownershipConditions.library
				: undefined,
		].filter((condition) => condition !== undefined);

		const exec = await this.executeQuery(
			async () => {
				const mainQuery = this.db
					.selectFrom("lucid_media")
					.leftJoin("lucid_media_translations as translation", (join) =>
						join.onRef("translation.media_id", "=", "lucid_media.id"),
					)
					.select((eb) => [
						"lucid_media.id",
						"lucid_media.key",
						"lucid_media.status",
						"lucid_media.storage_adapter_key",
						"lucid_media.uid",
						"lucid_media.storage_adapter_data",
						"lucid_media.folder_id",
						"lucid_media.parent_media_id",
						"lucid_media.relation_type",
						"lucid_media.e_tag",
						"lucid_media.origin",
						"lucid_media.type",
						"lucid_media.mime_type",
						"lucid_media.file_extension",
						"lucid_media.file_name",
						"lucid_media.file_size",
						"lucid_media.width",
						"lucid_media.height",
						"lucid_media.duration",
						"lucid_media.focal_x",
						"lucid_media.focal_y",
						"lucid_media.crop_x",
						"lucid_media.crop_y",
						"lucid_media.crop_width",
						"lucid_media.crop_height",
						"lucid_media.crop_rotation",
						"lucid_media.crop_skew_x",
						"lucid_media.crop_skew_y",
						"lucid_media.blur_hash",
						"lucid_media.average_color",
						"lucid_media.base64",
						"lucid_media.is_dark",
						"lucid_media.is_light",
						"lucid_media.hdr",
						"lucid_media.created_at",
						"lucid_media.updated_at",
						"lucid_media.is_deleted",
						"lucid_media.is_deleted_at",
						"lucid_media.deleted_by",
						"lucid_media.public",
						"lucid_media.owner_user_id",
						"lucid_media.is_system",
						eb.fn.min<string>("translation.title").as("title_sort"),
						this.database.fn
							.jsonArrayFrom(
								eb
									.selectFrom("lucid_media_translations")
									.select([
										"lucid_media_translations.title",
										"lucid_media_translations.alt",
										"lucid_media_translations.description",
										"lucid_media_translations.summary",
										"lucid_media_translations.locale_code",
									])
									.$if(
										props.queryParams.include?.includes("transcripts") === true,
										(qb) => qb.select("lucid_media_translations.transcript"),
									)
									.whereRef(
										"lucid_media_translations.media_id",
										"=",
										"lucid_media.id",
									),
							)
							.as("translations"),
						this.database.fn
							.jsonArrayFrom(
								eb
									.selectFrom("lucid_media as poster")
									.select([
										"poster.id",
										"poster.key",
										"poster.status",
										"poster.storage_adapter_key",
										"poster.uid",
										"poster.storage_adapter_data",
										"poster.public",
										"poster.origin",
										"poster.type",
										"poster.mime_type",
										"poster.file_extension",
										"poster.file_name",
										"poster.file_size",
										"poster.width",
										"poster.height",
										"poster.focal_x",
										"poster.focal_y",
										"poster.crop_x",
										"poster.crop_y",
										"poster.crop_width",
										"poster.crop_height",
										"poster.crop_rotation",
										"poster.crop_skew_x",
										"poster.crop_skew_y",
										"poster.blur_hash",
										"poster.average_color",
										"poster.base64",
										"poster.is_dark",
										"poster.is_light",
										"poster.hdr",
										this.database.fn
											.jsonArrayFrom(
												eb
													.selectFrom("lucid_media_translations")
													.select([
														"lucid_media_translations.title",
														"lucid_media_translations.alt",
														"lucid_media_translations.description",
														"lucid_media_translations.summary",
														"lucid_media_translations.locale_code",
													])
													.whereRef(
														"lucid_media_translations.media_id",
														"=",
														sql.ref("poster.id"),
													),
											)
											.as("translations"),
										activeMediaCropSelect(this.database, "poster.id"),
									])
									.whereRef("poster.parent_media_id", "=", "lucid_media.id")
									.where("poster.relation_type", "=", "poster")
									.where(
										"poster.is_deleted",
										"=",
										this.dbAdapter.getDefault("boolean", "false"),
									),
							)
							.as("poster"),
						activeMediaCropSelect(this.database, "lucid_media.id"),
					])
					.where("lucid_media.parent_media_id", "is", null)
					.where((eb) => eb.and(conditions))
					.groupBy("lucid_media.id");

				const countQuery = this.db
					.selectFrom("lucid_media")
					.select(sql`count(distinct lucid_media.id)`.as("count"))
					.leftJoin("lucid_media_translations as translation", (join) =>
						join.onRef("translation.media_id", "=", "lucid_media.id"),
					)
					.where("lucid_media.parent_media_id", "is", null)
					.where((eb) => eb.and(conditions));

				const { main, count } = queryBuilder.main(
					{
						main: mainQuery,
						count: countQuery,
					},
					{
						queryParams: props.queryParams,
						database: this.dbAdapter.config,
						meta: {
							tableKeys: {
								filters: {
									title: "translation.title",
									...this.config.queryConfig.tableKeys.filters,
									id: "lucid_media.id",
								},
								sorts: {
									title: "title_sort",
									...this.config.queryConfig.tableKeys.sorts,
								},
							},
							operators: {
								title: "contains",
							},
							customFilters: {
								ownership: ({ filter }) => {
									const types = (
										Array.isArray(filter.value) ? filter.value : [filter.value]
									).filter(
										(type): type is MediaOwnership["type"] =>
											typeof type === "string" &&
											Object.hasOwn(ownershipConditions, type),
									);
									if (types.length === 0) return ownershipConditions.library;

									return sql<SqlBool>`(${sql.join(
										types.map((type) => ownershipConditions[type]),
										sql` or `,
									)})`;
								},
							},
						},
					},
				);

				const [mainResult, countResult] = await Promise.all([
					main.execute(),
					count?.executeTakeFirst() as Promise<{ count: string } | undefined>,
				]);

				return [mainResult, countResult] as const;
			},
			{
				method: "selectMultipleFilteredFixed",
			},
		);
		if (exec.response.error) return exec.response;

		return this.validateResponse(exec, {
			...props.validation,
			mode: "multiple-count",
			select: [
				"id",
				"key",
				"status",
				"storage_adapter_key",
				"uid",
				"storage_adapter_data",
				"folder_id",
				"parent_media_id",
				"relation_type",
				"e_tag",
				"origin",
				"type",
				"mime_type",
				"file_extension",
				"file_name",
				"file_size",
				"width",
				"height",
				"duration",
				"focal_x",
				"focal_y",
				"crop_x",
				"crop_y",
				"crop_width",
				"crop_height",
				"crop_rotation",
				"crop_skew_x",
				"crop_skew_y",
				"blur_hash",
				"average_color",
				"base64",
				"is_dark",
				"is_light",
				"hdr",
				"created_at",
				"updated_at",
				"is_deleted",
				"is_deleted_at",
				"deleted_by",
				"public",
				"owner_user_id",
				"is_system",
				"translations",
				"poster",
				"crop",
			],
		});
	}
	/** The media an access level can read; library media needs `media:read` and other users' personal media `media:read-all`. */
	#accessCondition(access: MediaListAccess): RawBuilder<SqlBool> | undefined {
		if (access.type === "all") return undefined;
		if (access.type === "library") return ownershipConditions.library;
		if (!access.library) {
			return sql<SqlBool>`lucid_media.owner_user_id = ${access.userId}`;
		}
		return sql<SqlBool>`(${ownershipConditions.library} or lucid_media.owner_user_id = ${access.userId})`;
	}
}
