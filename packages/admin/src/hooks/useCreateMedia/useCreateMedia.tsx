import type {
	ErrorResponse,
	Media,
	MediaCropState,
	MediaImageMeta,
	MediaTranslation,
} from "@types";
import { createMemo, createSignal, flush } from "solid-js";
import api from "@/services/api";
import T from "@/translations";
import helpers from "@/utils/helpers";
import { getAudioMeta, getVideoMeta, type ImageMeta } from "@/utils/media-meta";
import { saveGeneratedMedia } from "@/utils/save-generated-media";
import { uploadMediaFile } from "@/utils/upload-session";

export const useCreateMedia = () => {
	const [getTitle, setTitle] = createSignal<MediaTranslation[]>([]);
	const [getAlt, setAlt] = createSignal<MediaTranslation[]>([]);
	const [getDescription, setDescription] = createSignal<MediaTranslation[]>([]);
	const [getSummary, setSummary] = createSignal<MediaTranslation[]>([]);
	const [getTranscript, setTranscript] = createSignal<MediaTranslation[]>([]);
	const [getKey, setKey] = createSignal<string>();
	const [getFolderId, setFolderId] = createSignal<number | null | undefined>(
		undefined,
	);
	const [getPublic, setPublic] = createSignal<boolean>(true);
	//* personal media is always private and outside folders
	const [getOwned, setOwned] = createSignal<boolean>(false);
	const [getUploadErrors, setUploadErrors] = createSignal<ErrorResponse>();
	const [getUploadLoading, setUploadLoading] = createSignal<boolean>(false);
	const [getUploadProgress, setUploadProgress] = createSignal<number>(0);

	// -------------------------
	// Mutations
	const createSingle = api.media.useCreateSingle();
	const createUploadSession = api.media.useCreateUploadSession();

	// -------------------------
	// Functions
	const uploadFile = async (
		file: File,
		publicValue: boolean,
		trackAsPrimary = true,
	) => {
		try {
			setUploadLoading(true);
			setUploadProgress(0);
			const uploadRes = await uploadMediaFile({
				file,
				scope: `media:create:${publicValue}`,
				start: () =>
					createUploadSession.action.mutate({
						body: {
							fileName: file.name,
							mimeType: file.type,
							size: file.size,
							public: publicValue,
						},
					}),
				onProgress: setUploadProgress,
			});
			if (uploadRes.error) {
				setUploadErrors(uploadRes.error);
				return null;
			}
			if (trackAsPrimary) setKey(uploadRes.data);
			return uploadRes.data;
		} catch (error) {
			setUploadErrors({
				status: 500,
				name: T()("media.upload.error.title"),
				message:
					error instanceof Error
						? error.message
						: T()("media.upload.error.description"),
			});
			return null;
		} finally {
			setUploadLoading(false);
		}
	};
	const saveGeneratedFile = async (requestId: string, publicValue: boolean) => {
		setUploadLoading(true);
		const key = await saveGeneratedMedia({
			requestId,
			public: publicValue,
			onError: (error) => setUploadErrors(error),
		});
		setUploadLoading(false);
		if (key) setKey(key);
		return key;
	};
	const createMedia = async (
		file: File | null,
		imageMeta: ImageMeta | null,
		options?: {
			title?: MediaTranslation[];
			alt?: MediaTranslation[];
			description?: MediaTranslation[];
			summary?: MediaTranslation[];
			transcript?: MediaTranslation[];
			folderId?: number | null;
			public?: boolean;
			posterId?: number | null;
			focalPoint?: MediaImageMeta["focalPoint"];
			origin?: Media["origin"];
			aiGenerationRequestId?: string;
			crop?: {
				file: File;
				state: MediaCropState;
				imageMeta: ImageMeta | null;
				focalPoint?: MediaImageMeta["focalPoint"];
			};
		},
	): Promise<Media | null> => {
		//* callers often set fields just before saving, and reads only show those writes once they're flushed
		flush();
		let fileKey = getKey();
		const owned = getOwned();
		const isPublic = owned ? false : (options?.public ?? getPublic());
		const mediaType = helpers.getMediaType(file?.type);
		const videoMeta =
			file && mediaType === "video" ? await getVideoMeta(file) : null;
		const audioMeta =
			file && mediaType === "audio" ? await getAudioMeta(file) : null;

		if (file) {
			const uploadFileRes = options?.aiGenerationRequestId
				? await saveGeneratedFile(options.aiGenerationRequestId, isPublic)
				: await uploadFile(file, isPublic);
			if (!uploadFileRes) return null;
			fileKey = uploadFileRes;
		}
		const cropKey = options?.crop
			? await uploadFile(options.crop.file, isPublic, false)
			: undefined;
		if (options?.crop && !cropKey) return null;
		const result = await createSingle.action.mutate({
			key: fileKey,
			fileName: file?.name,
			title: options?.title ?? getTitle(),
			alt: mediaType === "image" ? (options?.alt ?? getAlt()) : undefined,
			description:
				mediaType === "video" || mediaType === "audio"
					? (options?.description ?? getDescription())
					: undefined,
			summary:
				mediaType === "document"
					? (options?.summary ?? getSummary())
					: undefined,
			transcript:
				mediaType === "audio"
					? (options?.transcript ?? getTranscript())
					: undefined,
			origin: options?.origin ?? "human",
			aiGenerationRequestId: options?.aiGenerationRequestId,
			folderId: owned ? null : (options?.folderId ?? getFolderId() ?? null),
			owned,
			posterId: mediaType === "video" ? options?.posterId : undefined,
			width:
				mediaType === "image"
					? imageMeta?.width
					: mediaType === "video"
						? videoMeta?.width
						: undefined,
			height:
				mediaType === "image"
					? imageMeta?.height
					: mediaType === "video"
						? videoMeta?.height
						: undefined,
			duration:
				mediaType === "video" || mediaType === "audio"
					? (videoMeta?.duration ?? audioMeta?.duration ?? undefined)
					: undefined,
			focalPoint:
				mediaType === "image" ? (options?.focalPoint ?? undefined) : undefined,
			blurHash: mediaType === "image" ? imageMeta?.blurHash : undefined,
			averageColor: mediaType === "image" ? imageMeta?.averageColor : undefined,
			base64: mediaType === "image" ? imageMeta?.base64 : undefined,
			isDark: mediaType === "image" ? imageMeta?.isDark : undefined,
			isLight: mediaType === "image" ? imageMeta?.isLight : undefined,
			crop:
				mediaType === "image" && options?.crop && cropKey
					? {
							key: cropKey,
							fileName: options.crop.file.name,
							width: options.crop.imageMeta?.width ?? 1,
							height: options.crop.imageMeta?.height ?? 1,
							focalPoint: options.crop.focalPoint,
							blurHash: options.crop.imageMeta?.blurHash,
							averageColor: options.crop.imageMeta?.averageColor,
							base64: options.crop.imageMeta?.base64,
							isDark: options.crop.imageMeta?.isDark,
							isLight: options.crop.imageMeta?.isLight,
							state: options.crop.state,
						}
					: undefined,
		});

		return result.data;
	};

	// -------------------------
	// Memos
	const isLoading = createMemo(() => {
		return (
			createSingle.action.isPending ||
			createUploadSession.action.isPending ||
			getUploadLoading()
		);
	});
	const errors = createMemo(() => {
		return (
			createSingle.errors() || createUploadSession.errors() || getUploadErrors()
		);
	});

	// -------------------------
	// Return
	return {
		createMedia,
		setTitle,
		setAlt,
		setDescription,
		setSummary,
		setTranscript,
		setFolderId,
		setPublic,
		setOwned,
		errors: errors,
		isLoading: isLoading,
		uploadProgress: getUploadProgress,
		state: {
			title: getTitle,
			alt: getAlt,
			description: getDescription,
			summary: getSummary,
			transcript: getTranscript,
			key: getKey,
			folderId: getFolderId,
			public: getPublic,
			owned: getOwned,
			posterId: () => undefined,
		},
		reset: () => {
			setTitle([]);
			setAlt([]);
			setDescription([]);
			setSummary([]);
			setTranscript([]);
			setKey(undefined);
			setFolderId(undefined);
			setPublic(true);
			setOwned(false);
			setUploadErrors();
			setUploadProgress(0);
			createSingle.reset();
		},
	};
};
