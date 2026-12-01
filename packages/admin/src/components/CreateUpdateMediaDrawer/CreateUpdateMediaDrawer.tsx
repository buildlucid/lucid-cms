import type {
	ErrorResponse,
	Media,
	MediaCropState,
	MediaTranslation,
} from "@types";
import {
	TbOutlineCrop,
	TbOutlinePhoto,
	TbOutlineRotate,
	TbOutlineSearch,
	TbOutlineTarget,
	TbOutlineTrash,
	TbOutlineUpload,
	TbOutlineWand,
	TbOutlineX,
} from "solid-icons/tb";
import {
	type Accessor,
	type Component,
	createEffect,
	createMemo,
	createSignal,
	For,
	Show,
	untrack,
} from "solid-js";
import Button from "@/components/Button/Button";
import DetailsList from "@/components/DetailsList/DetailsList";
import Drawer from "@/components/Drawer/Drawer";
import ErrorMessage from "@/components/ErrorMessage/ErrorMessage";
import FocalPointEditorModal from "@/components/FocalPointEditorModal/FocalPointEditorModal";
import ImageCropEditorModal from "@/components/ImageCropEditorModal/ImageCropEditorModal";
import Input from "@/components/Input/Input";
import MediaLinkAccess from "@/components/MediaLinkAccess/MediaLinkAccess";
import Pill from "@/components/Pill/Pill";
import ProgressBar from "@/components/ProgressBar/ProgressBar";
import RadioCards from "@/components/RadioCards/RadioCards";
import Select from "@/components/Select/Select";
import Textarea from "@/components/Textarea/Textarea";
import { useCreateMedia } from "@/hooks/useCreateMedia/useCreateMedia";
import useMediaAltGeneration from "@/hooks/useMediaAltGeneration/useMediaAltGeneration";
import useMediaGeneration from "@/hooks/useMediaGeneration/useMediaGeneration";
import useSingleFileUpload from "@/hooks/useSingleFileUpload/useSingleFileUpload";
import { useUpdateMedia } from "@/hooks/useUpdateMedia/useUpdateMedia";
import api from "@/services/api";
import type { MediaGenerationTarget } from "@/store/aiModalsStore/aiModalsStore";
import contentLocaleStore from "@/store/contentLocaleStore/contentLocaleStore";
import T from "@/translations";
import dateHelpers from "@/utils/date-helpers";
import { getBodyError, getErrorObject } from "@/utils/error-helpers";
import helpers from "@/utils/helpers";
import {
	type ImageCropProvenance,
	type ImageCropSource,
	isSupportedCropMimeType,
	resolveStoredImageCropSource,
} from "@/utils/image-crop";
import {
	acceptedGenerationTypes,
	mediaGenerationTypes,
} from "@/utils/media-generation";
import mediaUrl from "@/utils/media-url";
import {
	getTranslation,
	recordToTranslations,
	updateTranslation,
} from "@/utils/translation-helpers";
import { captureVideoPosterFrame } from "@/utils/video-frame";

type MediaDrawerTab = "details" | "poster" | "access" | "meta";

interface CreateUpdateMediaPanelProps {
	id?: Accessor<number | undefined>;
	/** Offers to make new uploads personal. Leave it off where media must go in content, such as the document editor. */
	allowOwned?: boolean;
	initialFile?: Accessor<File | null | undefined>;
	/** Opens media generation as soon as the drawer opens to create media. */
	openMediaGenerationOnCreate?: Accessor<boolean>;
	state: {
		open: boolean;
		setOpen: (_state: boolean) => void;
		parentFolderId: Accessor<number | string | undefined>;
		accept?: string;
		zIndex?: number;
	};
	callbacks?: {
		onSuccess?: (_media: Media) => void;
		onMediaGenerationOpened?: () => void;
	};
}

const CreateUpdateMediaDrawer: Component<CreateUpdateMediaPanelProps> = (
	props,
) => {
	// ------------------------------
	// State & Hooks
	let posterInputRef: HTMLInputElement | undefined;
	let posterCaptureId = 0;
	let autoCapturedPoster:
		| {
				posterFile: File;
		  }
		| undefined;
	const [uploadErrors, setUploadErrors] = createSignal<ErrorResponse>();
	const [posterAlt, setPosterAlt] = createSignal<MediaTranslation[]>([]);
	const [posterSnapshotLoading, setPosterSnapshotLoading] = createSignal(false);
	const [posterFocalEditorOpen, setPosterFocalEditorOpen] = createSignal(false);
	const [posterCropEditorOpen, setPosterCropEditorOpen] = createSignal(false);
	const [activePosterCropSource, setActivePosterCropSource] =
		createSignal<ImageCropSource | null>(null);
	const [hydratedMediaId, setHydratedMediaId] = createSignal<number>();
	const createMedia = useCreateMedia();
	const createPosterMedia = useCreateMedia();
	const updateMedia = props.id ? useUpdateMedia(props.id) : null;
	const mediaAltGeneration = useMediaAltGeneration();
	const mediaGeneration = useMediaGeneration();
	const posterGenerationTargetId = mediaGeneration.getTargetId();

	const MediaFile = useSingleFileUpload({
		id: "file",
		disableRemoveCurrent: true,
		name: "file",
		accept: () =>
			panelMode() === "update"
				? media.data?.data.type === "image"
					? "image/*"
					: media.data?.data.type === "video"
						? "video/*"
						: media.data?.data.type === "audio"
							? "audio/*"
							: undefined
				: props.state.accept,
		required: true,
		errors: () => mutateErrors(),
		progress: () => ({
			active:
				Boolean(targetAction()?.isLoading()) && targetUploadProgress() > 0,
			value: targetUploadProgress(),
		}),
		mediaGeneration: {
			types: () =>
				panelMode() === "update"
					? mediaGenerationTypes.filter(
							(type) => type === media.data?.data.type,
						)
					: acceptedGenerationTypes(props.state.accept),
			disabled: () => coreMutateIsLoading(),
			onSetFile: () => {
				setUploadErrors(undefined);
			},
		},
		imageCrop: {
			enabled: () => currentMediaType() === "image",
			disabled: () => coreMutateIsLoading(),
			onSetFile: () => {
				setUploadErrors(undefined);
			},
		},
	});

	const PosterFile = useSingleFileUpload({
		id: "poster",
		name: "file",
		accept: "image/*",
		errors: () => mutateErrors(),
	});

	// ---------------------------------
	// Memos
	const panelMode = createMemo(() => {
		return props.id === undefined ? "create" : "update";
	});
	const locales = createMemo(() => contentLocaleStore.get.locales);
	const editableLocales = createMemo(() =>
		locales().length
			? locales().map((locale) => ({ code: locale.code }))
			: [{ code: null }],
	);

	// ---------------------------------
	// Queries & Mutations
	const media = api.media.useGetSingle({
		queryParams: {
			location: {
				id: props.id as Accessor<number | undefined>,
			},
		},
		enabled: () => panelMode() === "update" && props.state.open,
	});
	const existingPoster = createMemo(() => {
		const item = media.data?.data;
		return item?.type === "video" ? item.poster : null;
	});
	const updatePosterMedia = props.id
		? useUpdateMedia(() => existingPoster()?.id)
		: null;
	const updatePosterAlt = api.media.useUpdateSingle();
	const foldersHierarchy = api.mediaFolders.useGetHierarchy({
		queryParams: {},
	});

	// ---------------------------------
	// Memos
	//* Polls return new objects even when the file state is unchanged.
	const loadedMediaId = createMemo(() => media.data?.data.id);
	const loadedFileState = createMemo(
		() => {
			const item = media.data?.data;
			if (!item) return undefined;
			return {
				status: item.status,
				sources: item.type === "video" ? item.sources : undefined,
			};
		},
		{ equals: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
	);
	//* personal and system media stays private and out of folders
	const isLibraryMedia = createMemo(() =>
		panelMode() === "create"
			? !createMedia.state.owned()
			: media.data?.data.ownership.type === "library",
	);
	const showAltInput = createMemo(() => {
		if (MediaFile.getFile() !== null) {
			const type = helpers.getMediaType(MediaFile.getMimeType());
			return type === "image";
		}
		return panelMode() === "create" ? false : media.data?.data.type === "image";
	});
	const currentMediaType = createMemo(() => {
		if (MediaFile.getFile() !== null) {
			return helpers.getMediaType(MediaFile.getMimeType());
		}
		return media.data?.data.type;
	});
	const showPosterInput = createMemo(() => {
		return currentMediaType() === "video";
	});
	const showDescriptionInput = createMemo(() => {
		const type = currentMediaType();
		return type === "video" || type === "audio";
	});
	const showSummaryInput = createMemo(() => {
		return currentMediaType() === "document";
	});
	const showTranscriptInput = createMemo(() => {
		return currentMediaType() === "audio";
	});
	const showPosterAltInput = createMemo(() => {
		return (
			showPosterInput() &&
			PosterFile.getRemovedCurrent() !== true &&
			(PosterFile.getFile() !== null || existingPoster() != null)
		);
	});
	const posterPreview = createMemo(() => {
		const file = PosterFile.getCropFile() ?? PosterFile.getFile();
		if (file) {
			const url = URL.createObjectURL(file);
			return {
				name: file.name,
				url,
				focalPointUrl: url,
				isNew: true,
			};
		}

		if (PosterFile.getRemovedCurrent() !== true && existingPoster() != null) {
			const poster = existingPoster();
			if (!poster) return null;
			const source = resolveStoredImageCropSource(poster);
			const currentFile = PosterFile.getCurrentFile();
			const cropRemoved = PosterFile.getCropRemoved();
			return {
				name: T()("media.poster.label"),
				url: cropRemoved
					? (currentFile?.originalPreviewUrl ??
						currentFile?.originalUrl ??
						source.source.url)
					: (currentFile?.url ?? mediaUrl(poster, "thumbnail-medium")),
				focalPointUrl: cropRemoved
					? (currentFile?.originalFocalPointUrl ??
						currentFile?.originalUrl ??
						source.source.url)
					: (currentFile?.focalPointUrl ?? mediaUrl(poster, "thumbnail-large")),
				isNew: false,
			};
		}

		return null;
	});
	const posterHasCrop = createMemo(() => {
		return (
			PosterFile.getCropFile() !== null ||
			(PosterFile.getFile() === null &&
				!PosterFile.getCropRemoved() &&
				PosterFile.getCurrentFile()?.crop !== undefined)
		);
	});
	const mediaAltImage = createMemo(() => {
		if (!showAltInput()) return null;

		const file = MediaFile.getFile();
		if (file) return { file, filename: file.name };

		if (media.data?.data.type === "image" && media.data.data.url) {
			return {
				url: media.data.data.url,
				filename: media.data.data.fileName ?? media.data.data.key,
			};
		}

		return null;
	});
	const posterAltImage = createMemo(() => {
		if (!showPosterAltInput()) return null;

		const file = PosterFile.getFile();
		if (file) return { file, filename: file.name };

		const poster = existingPoster();
		if (poster?.url) {
			return {
				url: poster.url,
				filename: poster.fileName ?? poster.key,
			};
		}

		return null;
	});
	const posterImageGenerationSource = createMemo(() => {
		const file = PosterFile.getFile();
		if (file && helpers.getMediaType(file.type) === "image") {
			return {
				file,
				filename: file.name,
			};
		}

		const poster = existingPoster();
		if (
			PosterFile.getRemovedCurrent() !== true &&
			poster?.type === "image" &&
			poster.url
		) {
			return {
				url: poster.url,
				filename: poster.fileName ?? poster.key,
			};
		}

		return null;
	});
	const posterCropSource = createMemo<ImageCropSource | null>(() => {
		const file = PosterFile.getFile();
		if (file && helpers.getMediaType(file.type) === "image") {
			if (!isSupportedCropMimeType(file.type)) return null;

			return {
				file,
				name: file.name,
				mimeType: file.type,
				provenance: PosterFile.getFileProvenance() ?? { origin: "human" },
				crop: PosterFile.getCropState(),
			};
		}

		const poster = existingPoster();
		const source = poster ? resolveStoredImageCropSource(poster) : undefined;
		if (
			PosterFile.getRemovedCurrent() !== true &&
			poster?.type === "image" &&
			source &&
			isSupportedCropMimeType(source.source.meta.mimeType)
		) {
			return {
				url: source.source.url,
				name: poster.fileName ?? poster.key,
				mimeType: source.source.meta.mimeType,
				provenance: {
					origin: poster.origin,
				},
				crop: PosterFile.getCropRemoved()
					? undefined
					: PosterFile.getCropState(),
			};
		}

		return null;
	});
	const posterMeta = createMemo(() => {
		const file = PosterFile.getCropFile() ?? PosterFile.getFile();
		if (file) {
			return {
				fileSize: file.size,
				mimeType: file.type,
				extension: file.name.split(".").pop() || "",
				width: null,
				height: null,
			};
		}

		if (PosterFile.getRemovedCurrent() !== true && existingPoster() != null) {
			const poster = existingPoster();
			if (!poster) return null;
			const source = resolveStoredImageCropSource(poster);
			const meta = PosterFile.getCropRemoved()
				? source.source.meta
				: poster.meta;
			return {
				fileSize: meta.fileSize,
				mimeType: meta.mimeType,
				extension: meta.extension,
				width: meta.width,
				height: meta.height,
			};
		}

		return null;
	});
	const posterMetaPills = createMemo(() => {
		const meta = posterMeta();
		if (!meta) return [];

		const pills = [
			helpers.bytesToSize(meta.fileSize),
			meta.width && meta.height ? `${meta.width} x ${meta.height}` : undefined,
			meta.mimeType,
			meta.extension ? meta.extension.toUpperCase() : undefined,
		];

		return pills.filter(Boolean) as string[];
	});
	const posterEmptyDescription = createMemo(() => {
		if (PosterFile.getRemovedCurrent() && existingPoster()) {
			return T()("media.poster.pending.removed");
		}
		return T()("media.poster.empty.description");
	});
	const posterSnapshotSource = createMemo(() => {
		if (!showPosterInput() || posterPreview() !== null) return null;

		const file = MediaFile.getFile();
		if (file && helpers.getMediaType(file.type) === "video") {
			return file;
		}

		//* Capture frames from ready videos served directly by Lucid.
		const stored = media.data?.data;
		if (
			stored?.type === "video" &&
			stored.status === "ready" &&
			stored.sources.length === 1 &&
			stored.sources[0]?.url === stored.url
		) {
			return {
				url: stored.url,
				fileName: stored.fileName ?? stored.key,
			};
		}

		return null;
	});
	const fileSizeMeta = createMemo(() => {
		const values = [
			helpers.bytesToSize(media.data?.data.meta.fileSize ?? 0),
			posterMeta()?.fileSize !== undefined
				? helpers.bytesToSize(posterMeta()?.fileSize)
				: undefined,
		].filter(Boolean);
		return values.join(", ");
	});
	const extensionMeta = createMemo(() => {
		const values = [
			media.data?.data.meta.extension,
			posterMeta()?.extension,
		].filter(Boolean);
		return values.join(", ");
	});
	const storedImageMeta = createMemo(() => {
		const item = media.data?.data;
		return item?.type === "image" ? item.meta : null;
	});
	const mediaDimensions = createMemo(() => {
		const item = media.data?.data;
		if (item?.type !== "image" && item?.type !== "video") return null;
		if (item.meta.width === null || item.meta.height === null) return null;

		return `${item.meta.width} × ${item.meta.height}`;
	});
	const mediaDuration = createMemo(() => {
		const item = media.data?.data;
		if (item?.type !== "video" && item?.type !== "audio") return null;

		return helpers.formatMediaDuration(item.meta.duration);
	});
	const mediaFocalPoint = createMemo(() => {
		const point = storedImageMeta()?.focalPoint;
		if (!point) return null;

		return `${Math.round(point.x * 100)}%, ${Math.round(point.y * 100)}%`;
	});

	const folderOptions = createMemo(() => {
		const folders = foldersHierarchy.data?.data || [];
		const sorted = folders
			.slice()
			.sort((a, b) => (a.meta?.order ?? 0) - (b.meta?.order ?? 0))
			.map((f) => {
				let label = f.meta?.label ?? f.title;
				if (f.meta?.level && f.meta?.level > 0) label = `| ${label}`;
				return { value: f.id, label: label };
			});

		return [{ value: undefined, label: T()("media.folders.none") }, ...sorted];
	});

	const resolvedDefaultFolderId = createMemo(() => {
		const d = props.state.parentFolderId();
		if (d === undefined || d === "") return undefined;
		return typeof d === "string" ? Number.parseInt(d, 10) : d;
	});

	const coreMutateIsLoading = createMemo(() => {
		return panelMode() === "create"
			? createMedia.isLoading() || createPosterMedia.isLoading()
			: updateMedia?.isLoading() ||
					createMedia.isLoading() ||
					createPosterMedia.isLoading() ||
					updatePosterMedia?.isLoading() ||
					updatePosterAlt.action.isPending ||
					false;
	});
	const mutateErrors = createMemo(() => {
		return panelMode() === "create"
			? createMedia.errors() || createPosterMedia.errors() || uploadErrors()
			: updateMedia?.errors() ||
					createMedia.errors() ||
					createPosterMedia.errors() ||
					updatePosterMedia?.errors() ||
					uploadErrors() ||
					updatePosterAlt.errors();
	});

	const hasTranslationErrors = createMemo(() => {
		const titleErrors = getBodyError("title", mutateErrors())?.children;
		const altErrors = getBodyError("alt", mutateErrors())?.children;
		const descriptionErrors = getBodyError(
			"description",
			mutateErrors(),
		)?.children;
		const summaryErrors = getBodyError("summary", mutateErrors())?.children;
		const transcriptErrors = getBodyError(
			"transcript",
			mutateErrors(),
		)?.children;
		return (
			(titleErrors && titleErrors.length > 0) ||
			(altErrors && altErrors.length > 0) ||
			(descriptionErrors && descriptionErrors.length > 0) ||
			(summaryErrors && summaryErrors.length > 0) ||
			(transcriptErrors && transcriptErrors.length > 0)
		);
	});
	const hasDetailsErrors = createMemo(() => {
		return (
			Boolean(getBodyError("translations", mutateErrors())) ||
			Boolean(getBodyError("title", mutateErrors())) ||
			Boolean(getBodyError("alt", mutateErrors())) ||
			Boolean(getBodyError("description", mutateErrors())) ||
			Boolean(getBodyError("summary", mutateErrors())) ||
			Boolean(getBodyError("transcript", mutateErrors()))
		);
	});
	const hasAccessErrors = createMemo(() => {
		return (
			Boolean(getBodyError("folderId", mutateErrors())) ||
			Boolean(getBodyError("public", mutateErrors()))
		);
	});
	const hasPosterErrors = createMemo(() => {
		return Boolean(
			getBodyError("posterId", mutateErrors()) ||
			getBodyError("file", mutateErrors()) ||
			getBodyError("alt", updatePosterAlt.errors()),
		);
	});
	const showAccessTab = createMemo(() => {
		return (props.allowOwned && panelMode() === "create") || isLibraryMedia();
	});
	const visibleTabs = createMemo<MediaDrawerTab[]>(() => {
		const tabs: MediaDrawerTab[] = ["details"];
		if (showPosterInput()) tabs.push("poster");
		if (showAccessTab()) tabs.push("access");
		if (props.id !== undefined) tabs.push("meta");
		return tabs;
	});
	//* Fall back to details when the selected tab is hidden.
	const [activeTab, setActiveTab] = createSignal<MediaDrawerTab>(
		(current = "details") =>
			visibleTabs().includes(current) ? current : "details",
	);

	const targetAction = createMemo(() => {
		return panelMode() === "create" ? createMedia : updateMedia;
	});
	const targetUploadProgress = createMemo(() => {
		return targetAction()?.uploadProgress() ?? 0;
	});
	const posterUploadProgress = createMemo(() => {
		if (updatePosterMedia?.isLoading()) {
			return updatePosterMedia.uploadProgress();
		}
		return createPosterMedia.uploadProgress();
	});
	const posterUploadActive = createMemo(() => {
		return (
			(createPosterMedia.isLoading() || updatePosterMedia?.isLoading()) &&
			posterUploadProgress() > 0
		);
	});
	const targetState = createMemo(() => {
		return targetAction()?.state;
	});

	const MediaAltGenerationButton = mediaAltGeneration.createActionButton({
		image: mediaAltImage,
		media: () => ({
			id: media.data?.data.id,
			name: targetState()?.title(),
			alt: targetState()?.alt(),
		}),
		locales,
		setAlt: (value) => {
			targetAction()?.setAlt(value);
		},
		disabled: coreMutateIsLoading,
	});

	const PosterAltGenerationButton = mediaAltGeneration.createActionButton({
		image: posterAltImage,
		media: () => ({
			id: existingPoster()?.id,
			name: [],
			alt: posterAlt(),
		}),
		locales,
		setAlt: setPosterAlt,
		disabled: coreMutateIsLoading,
	});
	const posterGenerationTarget: MediaGenerationTarget = {
		types: () => ["image"],
		image: posterImageGenerationSource,
		setFile: async (file, meta) => {
			await PosterFile.setGeneratedFile(file, meta);
			setUploadErrors(undefined);
		},
		disabled: coreMutateIsLoading,
	};

	const mutateIsLoading = createMemo(() => {
		return (
			coreMutateIsLoading() ||
			mediaAltGeneration.isLoading() ||
			mediaGeneration.isLoading()
		);
	});

	const updateData = createMemo(() => {
		const state = targetState();
		const item = media.data?.data;
		const poster = existingPoster();
		const { changed, data } = helpers.updateData(
			{
				key: undefined,
				title: recordToTranslations(locales(), item?.title),
				alt:
					item?.type === "image"
						? recordToTranslations(locales(), item.alt)
						: undefined,
				description: showDescriptionInput()
					? item?.type === "video" || item?.type === "audio"
						? recordToTranslations(locales(), item.description)
						: []
					: undefined,
				summary: showSummaryInput()
					? item?.type === "document"
						? recordToTranslations(locales(), item.summary)
						: []
					: undefined,
				transcript: showTranscriptInput()
					? item?.type === "audio"
						? recordToTranslations(locales(), item.transcript)
						: []
					: undefined,
				folderId: item?.folderId ?? null,
				public: item?.public ?? true,
				posterId: showPosterInput() ? (poster?.id ?? null) : undefined,
				focalPoint:
					item?.type === "image" ? (item.meta.focalPoint ?? null) : undefined,
				posterAlt: showPosterAltInput()
					? recordToTranslations(locales(), poster?.alt)
					: undefined,
				posterFocalPoint: showPosterAltInput()
					? (poster?.meta.focalPoint ?? null)
					: undefined,
			},
			{
				key: state?.key(),
				title: state?.title(),
				alt: showAltInput() ? state?.alt() : undefined,
				description: showDescriptionInput() ? state?.description() : undefined,
				summary: showSummaryInput() ? state?.summary() : undefined,
				transcript: showTranscriptInput() ? state?.transcript() : undefined,
				folderId: state?.folderId(),
				public: state?.public(),
				posterId: showPosterInput()
					? PosterFile.getRemovedCurrent()
						? null
						: state?.posterId()
					: undefined,
				focalPoint:
					currentMediaType() === "image"
						? MediaFile.getFocalPoint()
						: undefined,
				posterAlt: showPosterAltInput() ? posterAlt() : undefined,
				posterFocalPoint: showPosterAltInput()
					? PosterFile.getFocalPoint()
					: undefined,
			},
		);

		let resChanged = changed;
		if (MediaFile.getFile()) resChanged = true;
		if (MediaFile.getCropFile() || MediaFile.getCropRemoved())
			resChanged = true;
		if (PosterFile.getFile()) resChanged = true;
		if (PosterFile.getCropFile() || PosterFile.getCropRemoved())
			resChanged = true;

		return {
			changed: resChanged,
			data: data,
		};
	});

	const mutateIsDisabled = createMemo(() => {
		if (panelMode() === "create") {
			return MediaFile.getFile() === null;
		}
		const id = loadedMediaId();
		if (id === undefined || hydratedMediaId() !== id) return true;
		return !updateData().changed;
	});

	const panelContent = createMemo(() => {
		if (panelMode() === "create") {
			return {
				title: T()("panels.media.create.title"),
				submit: T()("common.upload"),
			};
		}
		return {
			title: T()("panels.media.update.title"),
			submit: T()("common.update"),
		};
	});
	const panelFetchState = createMemo(() => {
		if (panelMode() === "create") {
			return {
				isLoading: foldersHierarchy.isLoading,
				isError: foldersHierarchy.isError,
			};
		}
		//* a failed background poll keeps showing the media it already has
		return {
			isLoading: media.isLoading || foldersHierarchy.isLoading,
			isError:
				(media.isError && media.data === undefined) || foldersHierarchy.isError,
		};
	});

	// ---------------------------------
	// Functions
	function inputError(index: number) {
		const errors = getBodyError("translations", mutateErrors())?.children;
		if (errors) return errors[index];
		return undefined;
	}
	function setFileError(message: string) {
		setUploadErrors({
			status: 400,
			name: T()("media.upload.error.title"),
			message,
			errors: {
				body: {
					file: {
						message,
					},
				},
			},
		});
	}
	function posterAltError(index: number) {
		const errors = getBodyError("alt", updatePosterAlt.errors())?.children;
		if (errors) return errors[index];
		return undefined;
	}
	function descriptionError(index: number) {
		const errors = getBodyError("description", mutateErrors())?.children;
		if (errors) return errors[index];
		return undefined;
	}
	function summaryError(index: number) {
		const errors = getBodyError("summary", mutateErrors())?.children;
		if (errors) return errors[index];
		return undefined;
	}
	function transcriptError(index: number) {
		const errors = getBodyError("transcript", mutateErrors())?.children;
		if (errors) return errors[index];
		return undefined;
	}
	function tabLabel(tab: MediaDrawerTab) {
		if (tab === "details") return T()("common.details");
		if (tab === "poster") return T()("media.poster.label");
		if (tab === "access") return T()("common.access");
		return T()("common.meta");
	}
	function tabHasError(tab: MediaDrawerTab) {
		if (tab === "details") return hasDetailsErrors();
		if (tab === "poster") return hasPosterErrors();
		if (tab === "access") return hasAccessErrors();
		return false;
	}
	function openPosterFileBrowser() {
		posterInputRef?.click();
	}
	function previewPosterFile() {
		const preview = posterPreview();
		if (!preview) return;
		const url = preview.url.includes("?")
			? preview.url.split("?")[0]
			: preview.url;
		window.open(url, "_blank");
	}
	function openPosterCropEditor() {
		const source = posterCropSource();
		if (!source) return;
		setActivePosterCropSource(source);
		setPosterCropEditorOpen(true);
	}
	async function applyPosterCrop(
		file: File,
		provenance: ImageCropProvenance,
		state: MediaCropState,
	): Promise<undefined> {
		await PosterFile.setCroppedFile(file, provenance, state);
		setUploadErrors(undefined);
		return undefined;
	}
	function clearPosterFile() {
		PosterFile.setGetFile(null);
		PosterFile.setGetRemovedCurrent(true);
		PosterFile.setFocalPoint(null);
	}
	function undoPosterFile() {
		PosterFile.setGetFile(null);
		PosterFile.setGetRemovedCurrent(false);
		PosterFile.setFocalPoint(existingPoster()?.meta.focalPoint ?? null);
		setPosterAlt(recordToTranslations(locales(), existingPoster()?.alt));
	}
	async function createPosterSnapshot() {
		const source = posterSnapshotSource();
		if (!source) return;

		const captureId = ++posterCaptureId;
		setPosterSnapshotLoading(true);

		try {
			const posterFile = await captureVideoPosterFrame(source);
			if (captureId !== posterCaptureId || posterFile === null) return;
			if (posterSnapshotSource() === null) return;

			PosterFile.setGetFile(posterFile);
			PosterFile.setGetRemovedCurrent(false);
			PosterFile.setFocalPoint(null);
			autoCapturedPoster = {
				posterFile,
			};
			setUploadErrors(undefined);
		} catch (_error) {
			return;
		} finally {
			if (captureId === posterCaptureId) setPosterSnapshotLoading(false);
		}
	}
	async function createPoster() {
		const file = PosterFile.getFile();
		const cropFile = PosterFile.getCropFile();
		const cropRemoved = PosterFile.getCropRemoved();
		if (!file && !cropFile && !cropRemoved) return undefined;

		if (file && !file.type.startsWith("image/")) {
			setFileError(T()("media.poster.image.only"));
			return null;
		}

		const imageMeta = await PosterFile.getImageMeta();
		const cropImageMeta = await PosterFile.getCropImageMeta();
		const poster = existingPoster();
		if (poster && updatePosterMedia) {
			updatePosterMedia.setTitle([]);
			updatePosterMedia.setAlt(posterAlt());
			updatePosterMedia.setFolderId(null);
			updatePosterMedia.setPublic(targetState()?.public() ?? true);
			updatePosterMedia.setFocalPoint(PosterFile.getFocalPoint() ?? undefined);

			const success = await updatePosterMedia.updateMedia(file, imageMeta, {
				type: "image",
				...PosterFile.getFileProvenance(),
				crop: cropFile
					? {
							file: cropFile,
							state: PosterFile.getCropState() as MediaCropState,
							imageMeta: cropImageMeta,
							focalPoint: PosterFile.getFocalPoint(),
						}
					: cropRemoved
						? null
						: undefined,
			});
			return success ? poster.id : null;
		}

		if (!file) return null;
		const createdPoster = await createPosterMedia.createMedia(file, imageMeta, {
			title: [],
			alt: posterAlt(),
			folderId: null,
			public: targetState()?.public() ?? true,
			focalPoint: PosterFile.getFocalPoint() ?? undefined,
			origin: PosterFile.getFileProvenance()?.origin,
			aiGenerationRequestId:
				PosterFile.getFileProvenance()?.aiGenerationRequestId,
			crop: cropFile
				? {
						file: cropFile,
						state: PosterFile.getCropState() as MediaCropState,
						imageMeta: cropImageMeta,
						focalPoint: PosterFile.getFocalPoint(),
					}
				: undefined,
		});

		return createdPoster?.id ?? null;
	}

	// ---------------------------------
	// Handlers
	const updateExistingPosterAlt = async () => {
		const poster = existingPoster();
		if (!poster || PosterFile.getFile() || PosterFile.getRemovedCurrent()) {
			return true;
		}

		const { changed } = helpers.updateData(
			{
				alt: recordToTranslations(locales(), poster.alt),
				focalPoint: poster.meta.focalPoint ?? null,
			},
			{ alt: posterAlt(), focalPoint: PosterFile.getFocalPoint() },
		);
		if (!changed) return true;

		await updatePosterAlt.action.mutate({
			id: poster.id,
			body: {
				alt: posterAlt(),
				focalPoint: PosterFile.getFocalPoint(),
			},
		});

		return true;
	};

	// ---------------------------------
	// Handlers
	const onSubmit = async () => {
		const imageMeta = await MediaFile.getImageMeta();
		const cropImageMeta = await MediaFile.getCropImageMeta();

		if (panelMode() === "create") {
			const posterId = showPosterInput() ? await createPoster() : undefined;
			if (posterId === null) return;

			const media = await createMedia.createMedia(
				MediaFile.getFile(),
				imageMeta,
				{
					posterId,
					focalPoint:
						currentMediaType() === "image"
							? (MediaFile.getFocalPoint() ?? undefined)
							: undefined,
					origin: MediaFile.getFileProvenance()?.origin,
					aiGenerationRequestId:
						MediaFile.getFileProvenance()?.aiGenerationRequestId,
					crop: MediaFile.getCropFile()
						? {
								file: MediaFile.getCropFile() as File,
								state: MediaFile.getCropState() as MediaCropState,
								imageMeta: cropImageMeta,
								focalPoint: MediaFile.getFocalPoint(),
							}
						: undefined,
				},
			);

			if (media === null) return;

			props.callbacks?.onSuccess?.(media);
			props.state.setOpen(false);
		} else {
			const posterId = await createPoster();
			if (posterId === null) return;
			if (posterId !== undefined) {
				updateMedia?.setPosterId(posterId);
			} else if (PosterFile.getRemovedCurrent()) {
				updateMedia?.setPosterId(null);
			}

			updateMedia?.setFocalPoint(
				currentMediaType() === "image" ? MediaFile.getFocalPoint() : undefined,
			);
			const success = await updateMedia?.updateMedia(
				MediaFile.getFile(),
				imageMeta,
				{
					type: currentMediaType() ?? "unknown",
					...MediaFile.getFileProvenance(),
					crop: MediaFile.getCropFile()
						? {
								file: MediaFile.getCropFile() as File,
								state: MediaFile.getCropState() as MediaCropState,
								imageMeta: cropImageMeta,
								focalPoint: MediaFile.getFocalPoint(),
							}
						: MediaFile.getCropRemoved()
							? null
							: undefined,
				},
			);

			if (!success) return;

			const posterAltSuccess = await updateExistingPosterAlt();
			if (!posterAltSuccess) return;

			props.state.setOpen(false);
		}
	};

	// ---------------------------------
	// Effects
	createEffect(
		() => [MediaFile.getFile(), props.state.open] as const,
		([file, panelOpen]) => {
			const captureId = ++posterCaptureId;

			if (!panelOpen || !file || helpers.getMediaType(file.type) !== "video") {
				untrack(() => {
					if (
						autoCapturedPoster &&
						PosterFile.getFile() === autoCapturedPoster.posterFile
					) {
						PosterFile.setGetFile(null);
						PosterFile.setFocalPoint(null);
					}
					autoCapturedPoster = undefined;
				});
				return;
			}
			if (untrack(() => posterPreview() !== null)) return;

			const shouldCapture = untrack(() => {
				const currentPosterFile = PosterFile.getFile();
				return (
					currentPosterFile === null ||
					currentPosterFile === autoCapturedPoster?.posterFile
				);
			});
			if (!shouldCapture) return;

			void captureVideoPosterFrame(file)
				.then((posterFile) => {
					if (
						captureId !== posterCaptureId ||
						posterFile === null ||
						MediaFile.getFile() !== file
					) {
						return;
					}

					const currentPosterFile = PosterFile.getFile();
					if (
						currentPosterFile !== null &&
						currentPosterFile !== autoCapturedPoster?.posterFile
					) {
						return;
					}

					PosterFile.setGetFile(posterFile);
					PosterFile.setGetRemovedCurrent(false);
					PosterFile.setFocalPoint(null);
					autoCapturedPoster = {
						posterFile,
					};
					setUploadErrors(undefined);
				})
				.catch(() => {
					if (captureId !== posterCaptureId) return;
				});
		},
	);

	createEffect(
		//* Hydrate on open or media change to preserve unsaved edits during polls.
		() => [props.state.open, panelMode(), loadedMediaId()] as const,
		([open, mode, id]) => {
			if (!open || id === undefined || mode !== "update") return;
			untrack(() => {
				const mediaData = media.data?.data;
				if (!mediaData) return;

				updateMedia?.setTitle(recordToTranslations(locales(), mediaData.title));
				updateMedia?.setAlt(
					mediaData.type === "image"
						? recordToTranslations(locales(), mediaData.alt)
						: [],
				);
				updateMedia?.setDescription(
					mediaData.type === "video" || mediaData.type === "audio"
						? recordToTranslations(locales(), mediaData.description)
						: [],
				);
				updateMedia?.setSummary(
					mediaData.type === "document"
						? recordToTranslations(locales(), mediaData.summary)
						: [],
				);
				updateMedia?.setTranscript(
					mediaData.type === "audio"
						? recordToTranslations(locales(), mediaData.transcript)
						: [],
				);
				updateMedia?.setFolderId(mediaData.folderId ?? null);
				updateMedia?.setPublic(mediaData.public ?? true);
				const poster = mediaData.type === "video" ? mediaData.poster : null;
				updateMedia?.setPosterId(poster?.id ?? null);
				setPosterAlt(recordToTranslations(locales(), poster?.alt));
				setPosterCropEditorOpen(false);
				setActivePosterCropSource(null);
				MediaFile.reset();
				const imageSource =
					mediaData.type === "image"
						? resolveStoredImageCropSource(mediaData)
						: undefined;
				MediaFile.setCurrentFile({
					...loadedFileState(),
					name: mediaData.fileName ?? mediaData.key,
					url:
						mediaData.type === "image"
							? mediaUrl(mediaData, "thumbnail-medium")
							: mediaData.url,
					focalPointUrl:
						mediaData.type === "image"
							? mediaUrl(mediaData, "thumbnail-large")
							: mediaData.url,
					originalUrl: imageSource?.source.url ?? mediaData.url,
					hdrUrl:
						mediaData.type === "image" && mediaData.meta.hdr !== null
							? mediaData.url
							: undefined,
					type: mediaData.type || undefined,
					mimeType:
						imageSource?.source.meta.mimeType ?? mediaData.meta.mimeType,
					origin: mediaData.origin,
					width:
						imageSource?.source.meta.width ??
						(mediaData.type === "image" ? mediaData.meta.width : null),
					height:
						imageSource?.source.meta.height ??
						(mediaData.type === "image" ? mediaData.meta.height : null),
					focalPoint:
						mediaData.type === "image"
							? (mediaData.meta.focalPoint ?? null)
							: null,
					originalFocalPoint:
						imageSource?.source.meta.focalPoint ??
						(mediaData.type === "image" ? mediaData.meta.focalPoint : null) ??
						null,
					crop: imageSource?.crop,
					originalPreviewUrl: imageSource?.crop
						? mediaUrl(imageSource.source, "thumbnail-medium")
						: undefined,
					originalFocalPointUrl: imageSource?.crop
						? mediaUrl(imageSource.source, "thumbnail-large")
						: undefined,
				});
				PosterFile.reset();
				if (poster) {
					const posterSource = resolveStoredImageCropSource(poster);
					PosterFile.setCurrentFile({
						status: poster.status,
						name: poster.fileName ?? T()("media.poster.label"),
						url: mediaUrl(poster, "thumbnail-medium"),
						focalPointUrl: mediaUrl(poster, "thumbnail-large"),
						originalUrl: posterSource.source.url,
						originalPreviewUrl: posterSource.crop
							? mediaUrl(posterSource.source, "thumbnail-medium")
							: undefined,
						originalFocalPointUrl: posterSource.crop
							? mediaUrl(posterSource.source, "thumbnail-large")
							: undefined,
						type: "image",
						mimeType: posterSource.source.meta.mimeType,
						origin: poster.origin,
						width: posterSource.source.meta.width,
						height: posterSource.source.meta.height,
						focalPoint: poster.meta.focalPoint ?? null,
						originalFocalPoint:
							posterSource.source.meta.focalPoint ??
							poster.meta.focalPoint ??
							null,
						crop: posterSource.crop,
					});
				}
				setHydratedMediaId(mediaData.id);
			});
		},
	);
	//* Refresh the preview when processing status or playback sources change.
	createEffect(
		loadedFileState,
		(state) => {
			if (!state || untrack(() => hydratedMediaId() !== loadedMediaId())) {
				return;
			}
			MediaFile.updateCurrentFile(state);
		},
		{ defer: true },
	);

	createEffect(
		() => [panelMode(), props.state.open, resolvedDefaultFolderId()] as const,
		([mode, open, newFolderId]) => {
			if (mode !== "create" || !open) return;
			if (untrack(createMedia.state.folderId) !== newFolderId) {
				createMedia.setFolderId(newFolderId);
			}
		},
	);

	createEffect(
		() =>
			props.state.open && panelMode() === "create"
				? props.initialFile?.()
				: undefined,
		(initialFile) => {
			if (!initialFile || untrack(MediaFile.getFile) === initialFile) return;
			MediaFile.setGetFile(initialFile);
			MediaFile.setGetRemovedCurrent(false);
			MediaFile.setFocalPoint(null);
			setUploadErrors(undefined);
		},
	);

	createEffect(
		() =>
			props.state.open &&
			panelMode() === "create" &&
			props.openMediaGenerationOnCreate?.() === true,
		(openGeneration) => {
			if (!openGeneration) return;
			untrack(() => {
				props.callbacks?.onMediaGenerationOpened?.();
				MediaFile.openMediaGeneration();
			});
		},
	);

	// ---------------------------------
	// Render
	return (
		<Drawer.Root
			open={props.state.open}
			onOpenChange={props.state.setOpen}
			loading={panelFetchState().isLoading}
			error={
				panelFetchState().isError ? T()("errors.generic.message") : undefined
			}
			initialLocale={panelMode() === "create" ? "default" : "active"}
			onReset={() => {
				createMedia.reset();
				createPosterMedia.reset();
				updateMedia?.reset();
				updatePosterMedia?.reset();
				updatePosterAlt.reset();
				MediaFile.reset();
				PosterFile.reset();
				posterCaptureId += 1;
				autoCapturedPoster = undefined;
				setPosterSnapshotLoading(false);
				setPosterAlt([]);
				setPosterFocalEditorOpen(false);
				setPosterCropEditorOpen(false);
				setActivePosterCropSource(null);
				setHydratedMediaId(undefined);
				setActiveTab("details");
				setUploadErrors(undefined);
			}}
			zIndex={props.state.zIndex}
		>
			{(contentLocale) => (
				<>
					<Drawer.Header>
						<Drawer.Title>{panelContent().title}</Drawer.Title>
						<Drawer.LocaleSelect invalid={hasTranslationErrors()} />
					</Drawer.Header>
					<Drawer.Form onSubmit={onSubmit}>
						<Drawer.Body class="flex flex-col gap-3">
							<MediaFile.Render />
							<Drawer.Tabs
								items={visibleTabs().map((tab) => ({
									value: tab,
									label: tabLabel(tab),
									invalid: tabHasError(tab),
								}))}
								value={activeTab()}
								onChange={setActiveTab}
							/>
							<Show when={activeTab() === "details"}>
								<For each={editableLocales()}>
									{(locale, index) => (
										<Show when={locale.code === (contentLocale() ?? null)}>
											<Input
												id={`name-${locale.code}`}
												value={
													getTranslation(targetState()?.title(), locale.code) ||
													""
												}
												onChange={(val) => {
													updateTranslation(targetAction()?.setTitle, {
														localeCode: locale.code,
														value: val,
													});
												}}
												name={`name-${locale.code}`}
												type="text"
												label={T()("common.name")}
												errors={getErrorObject(inputError(index())?.name)}
												autocomplete="off"
											/>
											<Show when={showAltInput()}>
												<Textarea
													id={`alt-${locale.code}`}
													value={
														getTranslation(targetState()?.alt(), locale.code) ||
														""
													}
													onChange={(val) => {
														updateTranslation(targetAction()?.setAlt, {
															localeCode: locale.code,
															value: val,
														});
													}}
													name={`alt-${locale.code}`}
													label={T()("common.alt")}
													errors={getErrorObject(inputError(index())?.alt)}
													rows={3}
													labelEnd={<MediaAltGenerationButton />}
												/>
											</Show>
											<Show when={showDescriptionInput()}>
												<Textarea
													id={`description-${locale.code}`}
													value={
														getTranslation(
															targetState()?.description(),
															locale.code,
														) || ""
													}
													onChange={(val) => {
														updateTranslation(targetAction()?.setDescription, {
															localeCode: locale.code,
															value: val,
														});
													}}
													name={`description-${locale.code}`}
													label={T()("common.description")}
													errors={getErrorObject(descriptionError(index()))}
												/>
											</Show>
											<Show when={showSummaryInput()}>
												<Textarea
													id={`summary-${locale.code}`}
													value={
														getTranslation(
															targetState()?.summary(),
															locale.code,
														) || ""
													}
													onChange={(val) => {
														updateTranslation(targetAction()?.setSummary, {
															localeCode: locale.code,
															value: val,
														});
													}}
													name={`summary-${locale.code}`}
													label={T()("common.summary")}
													errors={getErrorObject(summaryError(index()))}
												/>
											</Show>
											<Show when={showTranscriptInput()}>
												<Textarea
													id={`transcript-${locale.code}`}
													value={
														getTranslation(
															targetState()?.transcript(),
															locale.code,
														) || ""
													}
													onChange={(val) => {
														updateTranslation(targetAction()?.setTranscript, {
															localeCode: locale.code,
															value: val,
														});
													}}
													name={`transcript-${locale.code}`}
													label={T()("common.transcript")}
													description={T()("media.transcript.description")}
													errors={getErrorObject(transcriptError(index()))}
													rows={6}
													resize
												/>
											</Show>
										</Show>
									)}
								</For>
							</Show>
							<Show when={activeTab() === "poster" && showPosterInput()}>
								<input
									ref={posterInputRef}
									type="file"
									name="poster"
									id="poster"
									accept="image/*"
									class="hidden"
									onChange={(e) => {
										if (e.currentTarget.files?.length) {
											PosterFile.setGetFile(e.currentTarget.files[0]);
											PosterFile.setGetRemovedCurrent(false);
											PosterFile.setFocalPoint(null);
											e.currentTarget.value = "";
										}
									}}
								/>
								<div class="w-full rounded-md border border-border bg-input mb-3 overflow-hidden relative">
									<div class="grid grid-cols-[112px_1fr_auto] items-center gap-3 p-3">
										<div class="h-20 rounded-sm border border-border rectangle-background overflow-hidden flex items-center justify-center bg-background">
											<Show
												when={posterPreview()}
												fallback={<TbOutlinePhoto class="w-6 h-6 text-muted" />}
											>
												{(preview) => (
													<img
														src={preview().url}
														alt={preview().name}
														class="w-full h-full object-contain z-10"
													/>
												)}
											</Show>
										</div>
										<div class="min-w-0">
											<p class="text-sm font-medium text-subtitle truncate">
												{posterPreview()?.name ??
													T()("media.poster.none.selected")}
											</p>
											<Show
												when={posterMetaPills().length > 0}
												fallback={
													<p class="text-xs text-muted mt-1">
														{posterEmptyDescription()}
													</p>
												}
											>
												<div class="flex items-center gap-1.5 flex-wrap mt-2">
													<For each={posterMetaPills()}>
														{(pill) => (
															<Pill variant="outline" class="text-3xs">
																{pill}
															</Pill>
														)}
													</For>
													<Show when={posterPreview()?.isNew}>
														<Pill variant="primary-subtle" class="text-3xs">
															{T()("media.poster.pending.upload")}
														</Pill>
													</Show>
													<Show when={PosterFile.getCropRemoved()}>
														<Pill variant="warning-subtle" class="text-3xs">
															{T()("media.crop.pending.removed")}
														</Pill>
													</Show>
												</div>
											</Show>
										</div>
										<div class="flex items-center justify-center gap-1 self-center">
											<Show when={posterPreview()}>
												<Button
													type="button"
													variant="ghost"
													size="xs"
													shape="square"
													onClick={previewPosterFile}
													tooltip={T()("common.preview")}
													aria-label={T()("common.preview")}
												>
													<TbOutlineSearch size={14} />
												</Button>
												<Button
													type="button"
													variant="ghost"
													size="xs"
													shape="square"
													onClick={() => setPosterFocalEditorOpen(true)}
													tooltip={T()("media.focal.point.edit")}
													aria-label={T()("media.focal.point.edit")}
												>
													<TbOutlineTarget size={14} />
												</Button>
												<Show when={posterCropSource()}>
													<Button
														type="button"
														variant="ghost"
														size="xs"
														shape="square"
														onClick={openPosterCropEditor}
														tooltip={T()("media.crop.action")}
														aria-label={T()("media.crop.action")}
													>
														<TbOutlineCrop size={14} />
													</Button>
												</Show>
												<Show when={posterHasCrop()}>
													<Button
														type="button"
														variant="danger-ghost"
														size="xs"
														shape="square"
														onClick={PosterFile.removeCrop}
														tooltip={T()("media.crop.remove")}
														aria-label={T()("media.crop.remove")}
													>
														<TbOutlineTrash size={14} />
													</Button>
												</Show>
											</Show>
											<Show when={posterSnapshotSource()}>
												<Button
													type="button"
													variant="ghost"
													size="xs"
													shape="square"
													onClick={(event) => {
														event.preventDefault();
														event.stopPropagation();
														void createPosterSnapshot();
													}}
													tooltip={T()("media.poster.snapshot.create")}
													aria-label={T()("media.poster.snapshot.create")}
													loading={posterSnapshotLoading()}
													disabled={
														posterSnapshotLoading() || mutateIsLoading()
													}
												>
													<TbOutlinePhoto size={14} />
												</Button>
											</Show>
											<Show
												when={mediaGeneration.isOffered(posterGenerationTarget)}
											>
												<Button
													type="button"
													variant="ghost"
													size="xs"
													shape="square"
													onClick={(event) => {
														event.preventDefault();
														event.stopPropagation();
														mediaGeneration.open(
															posterGenerationTarget,
															posterGenerationTargetId,
														);
													}}
													tooltip={mediaGeneration.getTooltip(
														posterGenerationTarget,
													)}
													aria-label={mediaGeneration.getLabel(
														posterGenerationTarget,
													)}
													aria-disabled={
														mediaGeneration.isDisabled(posterGenerationTarget)
															? "true"
															: undefined
													}
													aria-busy={
														mediaGeneration.isTargetLoading(
															posterGenerationTargetId,
														)
															? "true"
															: undefined
													}
													loading={mediaGeneration.isTargetLoading(
														posterGenerationTargetId,
													)}
													disabled={
														mediaGeneration.isDisabled(
															posterGenerationTarget,
														) &&
														!mediaGeneration.accessState(posterGenerationTarget)
															.disabled
													}
													class={
														mediaGeneration.accessState(posterGenerationTarget)
															.disabled
															? "opacity-80 cursor-not-allowed"
															: undefined
													}
												>
													<TbOutlineWand size={14} />
												</Button>
											</Show>
											<Button
												type="button"
												variant="ghost"
												size="xs"
												shape="square"
												onClick={openPosterFileBrowser}
												tooltip={T()("common.upload")}
												aria-label={T()("common.upload")}
											>
												<TbOutlineUpload size={14} />
											</Button>
											<Show when={posterPreview()}>
												<Button
													type="button"
													variant="danger-ghost"
													size="xs"
													shape="square"
													onClick={clearPosterFile}
													tooltip={T()("common.remove")}
													aria-label={T()("common.remove")}
												>
													<TbOutlineX size={14} />
												</Button>
											</Show>
											<Show
												when={
													PosterFile.getRemovedCurrent() && existingPoster()
												}
											>
												<Button
													type="button"
													variant="ghost"
													size="xs"
													shape="square"
													onClick={undoPosterFile}
													tooltip={T()("media.file.back.to.current")}
													aria-label={T()("media.file.back.to.current")}
												>
													<TbOutlineRotate size={14} />
												</Button>
											</Show>
										</div>
									</div>
									<Show when={posterPreview()}>
										{(preview) => (
											<FocalPointEditorModal
												state={{
													open: posterFocalEditorOpen(),
													setOpen: setPosterFocalEditorOpen,
												}}
												src={preview().focalPointUrl ?? preview().url}
												alt={preview().name}
												dimensions={{
													width: posterMeta()?.width,
													height: posterMeta()?.height,
												}}
												value={PosterFile.getFocalPoint()}
												onSave={PosterFile.setFocalPoint}
											/>
										)}
									</Show>
									<ImageCropEditorModal
										state={{
											open: posterCropEditorOpen(),
											setOpen: setPosterCropEditorOpen,
										}}
										source={activePosterCropSource()}
										onApply={applyPosterCrop}
									/>
									<Show when={posterUploadActive()}>
										<div class="absolute inset-x-0 bottom-0 z-20">
											<ProgressBar
												value={posterUploadProgress()}
												size="md"
												square
											/>
										</div>
									</Show>
								</div>
								<Show when={showPosterAltInput()}>
									<For each={editableLocales()}>
										{(locale, index) => (
											<Show when={locale.code === (contentLocale() ?? null)}>
												<Textarea
													id={`poster-alt-${locale.code}`}
													value={getTranslation(posterAlt(), locale.code) || ""}
													onChange={(val) => {
														updateTranslation(setPosterAlt, {
															localeCode: locale.code,
															value: val,
														});
													}}
													name={`poster-alt-${locale.code}`}
													label={T()("media.poster.alt")}
													errors={getErrorObject(posterAltError(index()))}
													rows={3}
													labelEnd={<PosterAltGenerationButton />}
												/>
											</Show>
										)}
									</For>
								</Show>
							</Show>
							<Show when={activeTab() === "access" && showAccessTab()}>
								<Show when={props.allowOwned && panelMode() === "create"}>
									<RadioCards
										id="owned"
										name="owned"
										value={createMedia.state.owned() ? "personal" : "library"}
										onChange={(value) =>
											createMedia.setOwned(value === "personal")
										}
										label={T()("media.ownership")}
										options={[
											{
												value: "library",
												label: T()("media.ownership.library"),
												description: T()("media.ownership.library.description"),
											},
											{
												value: "personal",
												label: T()("media.ownership.personal"),
												description: T()("media.ownership.owned.description"),
											},
										]}
									/>
								</Show>
								<Show when={isLibraryMedia()}>
									<Select
										id="media-folder"
										value={targetState()?.folderId() ?? undefined}
										onChange={(val) => {
											const id =
												typeof val === "string"
													? Number.parseInt(val, 10)
													: val;
											targetAction()?.setFolderId(id);
										}}
										name="media-folder"
										options={folderOptions()}
										label={T()("common.folder")}
										required={false}
										errors={getBodyError("folderId", mutateErrors())}
									/>
									<MediaLinkAccess
										id="public"
										value={targetState()?.public() ?? true}
										onChange={(value) => targetAction()?.setPublic(value)}
										errors={getBodyError("public", mutateErrors())}
									/>
								</Show>
							</Show>
							<Show when={activeTab() === "meta" && props.id !== undefined}>
								<DetailsList
									layout="columns"
									class="mb-6 last:mb-0"
									items={[
										{
											label: T()("common.file.size"),
											value: fileSizeMeta(),
										},
										{
											label: T()("common.dimensions"),
											value: mediaDimensions(),
											show: mediaDimensions() !== null,
										},
										{
											label: T()("common.duration"),
											value: mediaDuration(),
											show: mediaDuration() !== null,
										},
										{
											label: T()("common.average.colour"),
											value: storedImageMeta()?.averageColor,
											show: Boolean(storedImageMeta()?.averageColor),
										},
										{
											label: T()("common.focal.point"),
											value: mediaFocalPoint(),
											show: mediaFocalPoint() !== null,
										},
										{
											label: T()("common.extension"),
											value: extensionMeta(),
										},
										{
											label: T()("common.mime.type"),
											value: media.data?.data.meta.mimeType,
										},
										{
											label: T()("common.created.at"),
											value: dateHelpers.formatDate(media.data?.data.createdAt),
										},
										{
											label: T()("common.updated.at"),
											value: dateHelpers.formatDate(media.data?.data.updatedAt),
										},
									]}
								/>
							</Show>
						</Drawer.Body>
						<Drawer.Footer>
							<ErrorMessage theme="basic" message={mutateErrors()?.message} />
							<Drawer.Actions>
								<Button
									size="md"
									variant="outline"
									onClick={() => props.state.setOpen(false)}
								>
									{T()("common.close")}
								</Button>
								<Button
									type="submit"
									variant="primary"
									size="md"
									loading={mutateIsLoading()}
									disabled={mutateIsDisabled()}
								>
									{panelContent().submit}
								</Button>
							</Drawer.Actions>
						</Drawer.Footer>
					</Drawer.Form>
				</>
			)}
		</Drawer.Root>
	);
};

export default CreateUpdateMediaDrawer;
