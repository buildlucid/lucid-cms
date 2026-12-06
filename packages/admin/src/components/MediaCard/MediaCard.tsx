import type { Media } from "@types";
import classNames from "classnames";
import { TbOutlineSettings, TbOutlineUserShield } from "solid-icons/tb";
import { type Accessor, type Component, createMemo, Show } from "solid-js";
import ActionMenu, {
	type ActionMenuItem,
} from "@/components/ActionMenu/ActionMenu";
import AspectRatio from "@/components/AspectRatio/AspectRatio";
import Checkbox from "@/components/Checkbox/Checkbox";
import Copy from "@/components/Copy/Copy";
import type { MediaDrag } from "@/components/MediaList/MediaList";
import MediaPreview from "@/components/MediaPreview/MediaPreview";
import { mediaStatusBorderClass } from "@/components/MediaStatusPreview/MediaStatusPreview";
import { Permissions } from "@/constants/permissions";
import type useRowTarget from "@/hooks/useRowTarget/useRowTarget";
import mediaStore from "@/store/mediaStore/mediaStore";
import userStore from "@/store/userStore/userStore";
import T from "@/translations";
import type { AiFeatureAccessState } from "@/utils/ai-feature-access";
import helpers from "@/utils/helpers";
import { isSupportedCropMimeType } from "@/utils/image-crop";
import { canShareMediaFile, shareMediaFile } from "@/utils/share-media";

interface MediaCardProps {
	media: Media;
	rowTarget: ReturnType<
		typeof useRowTarget<
			| "clear"
			| "delete"
			| "update"
			| "restore"
			| "deletePermanently"
			| "view"
			| "viewShareLinks"
			| "createShareLink"
			| "deleteAllShareLinks"
			| "download"
			| "export"
			| "addToLibrary"
		>
	>;
	contentLocale?: string;
	ownerName?: string;
	showingDeleted?: Accessor<boolean>;
	/** Whether the media can be added to the agent's chat, which makes it selectable. */
	canAddToChat?: (media: Media) => boolean;
	dragDrop: MediaDrag;
	onGenerateAlt?: (_media: Media) => void;
	onCrop?: (_media: Media) => void;
	aiAltAccessState?: AiFeatureAccessState;
	aiAltFeatureEnabled?: boolean;
}

export const MediaCardLoading: Component = () => {
	// ----------------------------------
	// Return
	return (
		<li class={"bg-background border-border border rounded-md"}>
			<AspectRatio ratio="16:9">
				<span class="skeleton block w-full h-full rounded-b-none" />
			</AspectRatio>
			<div class="p-4">
				<span class="skeleton block h-5 w-1/2 mb-2" />
				<span class="skeleton block h-5 w-full" />
			</div>
		</li>
	);
};

const MediaCard: Component<MediaCardProps> = (props) => {
	// ----------------------------------
	// Functions
	const openMediaAction = (
		trigger:
			| "clear"
			| "delete"
			| "update"
			| "restore"
			| "deletePermanently"
			| "view"
			| "viewShareLinks"
			| "createShareLink"
			| "deleteAllShareLinks"
			| "download"
			| "export"
			| "addToLibrary",
	) => {
		props.rowTarget.setTargetId(props.media.id);
		props.rowTarget.setTrigger(trigger, true);
	};

	// ----------------------------------
	// Memos
	const hasUpdatePermission = createMemo(() => {
		return userStore.get.hasPermission([Permissions.MediaUpdate]).all;
	});
	const canReadMedia = createMemo(() => {
		return userStore.get.hasPermission([Permissions.MediaRead]).all;
	});
	const hasCreatePermission = createMemo(() => {
		return userStore.get.hasPermission([Permissions.MediaCreate]).all;
	});
	const hasDeletePermission = createMemo(() => {
		return userStore.get.hasPermission([Permissions.MediaDelete]).all;
	});
	const hasGenerateAltTextPermission = createMemo(() => {
		return userStore.get.hasPermission([Permissions.AiGenerateAltText]).all;
	});
	const ownership = createMemo(() => props.media.ownership);
	const isLibrary = createMemo(() => ownership().type === "library");
	const isOwn = createMemo(() => {
		const current = ownership();
		return current.type === "user" && current.userId === userStore.get.user?.id;
	});
	//* other people's personal media and system media can only be viewed, downloaded or removed here
	const canEdit = createMemo(
		() => hasUpdatePermission() && (isLibrary() || isOwn()),
	);
	const canDelete = createMemo(
		() => hasDeletePermission() && ownership().type !== "system",
	);
	const ownershipLabel = createMemo(() => {
		const current = ownership();
		if (current.type === "system") return T()("media.ownership.system");
		if (current.type !== "user") return undefined;
		if (isOwn() || !props.ownerName) return T()("media.ownership.personal");
		return T()("media.ownership.owned.by", { name: props.ownerName });
	});
	const title = createMemo(() => {
		return helpers.getTranslation(props.media.title, props.contentLocale);
	});
	const displayTitle = createMemo(() => {
		return title() || helpers.formatFileNameTitle(props.media.fileName);
	});
	const alt = createMemo(() => {
		if (props.media.type !== "image") return null;
		return helpers.getTranslation(props.media.alt, props.contentLocale);
	});
	const isSelected = createMemo(() => {
		return mediaStore.get.selectedMedia.includes(props.media.id);
	});
	const showCheckbox = createMemo(
		() => isSelected() || mediaStore.get.selectedMedia.length > 0,
	);
	//* selectable when a selection action can take it: restoring or deleting, or adding it to the chat
	const canSelect = createMemo(() => {
		if (props.showingDeleted?.()) {
			return canEdit() || canDelete();
		}
		return canDelete() || props.canAddToChat?.(props.media) === true;
	});
	const aiAltAccessDisabledToast = createMemo(() => {
		if (
			props.aiAltAccessState?.disabled !== true ||
			props.aiAltAccessState.reason === "no-permission"
		) {
			return undefined;
		}

		return {
			title: props.aiAltAccessState.title,
			message: props.aiAltAccessState.message,
			status: "warning" as const,
		};
	});
	const showCropAction = createMemo(() => {
		return (
			props.media.status === "ready" &&
			props.media.type === "image" &&
			isSupportedCropMimeType(props.media.meta.mimeType) &&
			!props.showingDeleted?.() &&
			props.onCrop !== undefined
		);
	});
	const actionMenuActions = createMemo<ActionMenuItem[]>(() => [
		{
			label: T()("common.preview"),
			type: "button",
			icon: "eye",
			onClick: () => openMediaAction("view"),
			permission: true,
			show: props.showingDeleted?.() === true || !canEdit(),
		},
		{
			label: T()("common.edit"),
			type: "button",
			icon: "pen",
			onClick: () => openMediaAction("update"),
			permission: canEdit(),
			show: !props.showingDeleted?.(),
		},
		{
			label: T()("common.restore"),
			type: "button",
			icon: "restore",
			onClick: () => openMediaAction("restore"),
			permission: canDelete(),
			show: props.showingDeleted?.() !== false,
			variant: "primary",
		},
		{
			label: T()("media.images.action"),
			type: "group",
			icon: "image",
			show:
				props.media.type === "image" &&
				props.media.status === "ready" &&
				canEdit(),
			actions: [
				{
					label: T()("media.crop.action"),
					type: "button",
					icon: "crop",
					onClick: () => {
						props.onCrop?.(props.media);
					},
					permission: hasUpdatePermission(),
					show: showCropAction(),
				},
				{
					label: T()("ai.media.alt.generate.action"),
					type: "button",
					icon: "sparkle",
					onClick: () => {
						props.onGenerateAlt?.(props.media);
					},
					permission: hasGenerateAltTextPermission(),
					disabled:
						props.aiAltAccessState?.disabled === true &&
						props.aiAltAccessState.reason !== "no-permission",
					disabledToast: aiAltAccessDisabledToast(),
					show:
						props.aiAltFeatureEnabled !== false &&
						props.onGenerateAlt !== undefined &&
						!props.showingDeleted?.() &&
						hasUpdatePermission(),
				},
				{
					label: T()("media.processed.clear.action"),
					type: "button",
					icon: "broom",
					onClick: () => openMediaAction("clear"),
					permission: hasUpdatePermission(),
					variant: "danger",
				},
			],
		},
		{
			label: T()("media.share.links.action"),
			type: "group",
			icon: "share",
			//* personal and system media can't be shared by link
			show:
				!props.showingDeleted?.() &&
				props.media.status === "ready" &&
				isLibrary(),
			actions: [
				{
					label: T()("media.share.links.create.action"),
					type: "button",
					icon: "plus",
					onClick: () => openMediaAction("createShareLink"),
					permission: hasCreatePermission(),
				},
				{
					label: T()("media.share.links.view.action"),
					type: "button",
					icon: "eye",
					onClick: () => openMediaAction("viewShareLinks"),
					permission: canReadMedia(),
				},
				{
					label: T()("common.share.via"),
					type: "button",
					icon: "share",
					onClick: () => void shareMediaFile(props.media),
					permission: canReadMedia(),
					show: canShareMediaFile(props.media),
				},
				{
					label: T()("media.share.links.delete.action"),
					type: "button",
					icon: "trash",
					onClick: () => openMediaAction("deleteAllShareLinks"),
					permission: hasUpdatePermission(),
					variant: "danger",
				},
			],
		},
		{
			label: T()("common.download"),
			type: "button",
			icon: "download",
			onClick: () => openMediaAction("download"),
			permission: canReadMedia(),
			show: !props.showingDeleted?.() && props.media.status === "ready",
		},
		{
			label: T()("common.export"),
			type: "button",
			icon: "export",
			onClick: () => openMediaAction("export"),
			permission: canReadMedia(),
			//* personal and system media belong to their owner, so only library media moves between sites
			show:
				!props.showingDeleted?.() &&
				props.media.status === "ready" &&
				isLibrary(),
		},
		{
			label: T()("media.library.add.action"),
			type: "button",
			icon: "user",
			onClick: () => openMediaAction("addToLibrary"),
			permission: hasCreatePermission(),
			show: isOwn() && !props.showingDeleted?.(),
			variant: "danger",
		},
		{
			label: T()("common.delete"),
			type: "button",
			icon: "trash",
			onClick: () => openMediaAction("delete"),
			permission: canDelete(),
			show: !props.showingDeleted?.(),
			variant: "danger",
		},
		{
			label: T()("actions.delete.permanently"),
			type: "button",
			icon: "trash",
			onClick: () => openMediaAction("deletePermanently"),
			permission: canDelete(),
			show: props.showingDeleted?.() !== false,
			variant: "danger",
		},
	]);

	// ----------------------------------
	// Return
	return (
		<li
			ref={props.dragDrop.draggable({ type: "media", id: props.media.id })}
			class={classNames(
				"bg-card hover:bg-background-hover border rounded-md group overflow-hidden relative transition-colors",
				mediaStatusBorderClass(props.media.status),
				{
					"cursor-pointer": canEdit() || props.showingDeleted?.(),
				},
			)}
			onClick={(event) => {
				if (event.shiftKey && canSelect()) {
					if (isSelected()) {
						mediaStore.get.removeSelectedMedia(props.media.id);
					} else {
						mediaStore.get.addSelectedMedia(props.media.id);
					}
					return;
				}
				props.rowTarget.setTargetId(props.media.id);
				if (props.showingDeleted?.() || !canEdit()) {
					props.rowTarget.setTrigger("view", true);
				} else {
					props.rowTarget.setTrigger("update", true);
				}
			}}
			onKeyUp={() => {}}
			onKeyDown={() => {}}
			onKeyPress={() => {}}
		>
			<div class="absolute top-3 right-3 z-30 opacity-0 group-hover:opacity-100">
				<ActionMenu actions={actionMenuActions()} placement="bottom-start" />
			</div>
			{/* Image */}
			<div class="relative">
				<Show when={canSelect()}>
					{/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- stops the card opening when the checkbox is clicked; the checkbox inside handles the keyboard */}
					<div
						class={classNames(
							"absolute top-3 left-3 z-30 flex size-7 items-center justify-center rounded-md border border-border bg-card shadow-raised transition-opacity duration-200 focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100",
							{ "opacity-0": !showCheckbox() },
						)}
						onClick={(e) => e.stopPropagation()}
					>
						<Checkbox
							id={`media-card-${props.media.id}`}
							value={isSelected()}
							aria-label={T()("common.select")}
							onChange={() => {
								if (isSelected()) {
									mediaStore.get.removeSelectedMedia(props.media.id);
								} else {
									mediaStore.get.addSelectedMedia(props.media.id);
								}
							}}
						/>
					</div>
				</Show>
				<Show when={ownershipLabel()}>
					{(label) => (
						<span
							class="absolute bottom-2 left-2 z-30 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-subtitle shadow-raised"
							role="img"
							aria-label={label()}
							title={`${label()}. ${
								ownership().type === "system"
									? T()("media.ownership.system.description")
									: T()("media.ownership.user.description")
							}`}
						>
							<Show
								when={ownership().type === "system"}
								fallback={<TbOutlineUserShield size={12} />}
							>
								<TbOutlineSettings size={12} />
							</Show>
						</span>
					)}
				</Show>
				<Show when={props.media.type === "image" && props.media.meta.hdr}>
					<span
						class="absolute right-2 bottom-2 z-30 rounded-sm border border-border bg-card px-1.5 py-0.5 text-2xs font-medium text-subtitle shadow-raised"
						title={T()("media.hdr.description")}
					>
						HDR
					</span>
				</Show>
				<AspectRatio
					ratio="16:9"
					contentClass={classNames("overflow-hidden z-0 bg-card-hover", {
						"rectangle-background":
							props.media.type === "image" ||
							(props.media.type === "video" && props.media.poster),
					})}
				>
					<MediaPreview
						media={{
							status: props.media.status,
							type: props.media.type,
							url: props.media.url,
							delivery: props.media.delivery,
							sources:
								props.media.type === "video" ? props.media.sources : undefined,
							poster:
								props.media.type === "video" ? props.media.poster : undefined,
							mimeType: props.media.meta.mimeType,
						}}
						alt={alt() || displayTitle() || ""}
						imageFit={
							props.media.type === "image" ||
							(props.media.type === "video" && props.media.poster)
								? "contain"
								: undefined
						}
					/>
				</AspectRatio>
			</div>
			{/* Content */}
			<div class="min-w-0 border-t border-border p-3">
				<h3 class="mb-0.5 line-clamp-1 text-sm">{displayTitle() || "-"}</h3>
				<Copy.Button
					label={props.media.key}
					value={props.media.url}
					class="text-xs"
				/>
			</div>
		</li>
	);
};

export default MediaCard;
