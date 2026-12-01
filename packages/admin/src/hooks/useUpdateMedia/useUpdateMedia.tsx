import type {
	ErrorResponse,
	Media,
	MediaCropState,
	MediaImageMeta,
	MediaTranslation,
	MediaType,
} from "@types";
import { type Accessor, createMemo, createSignal, flush } from "solid-js";
import api from "@/services/api";
import T from "@/translations";
import { getAudioMeta, getVideoMeta, type ImageMeta } from "@/utils/media-meta";
import { saveGeneratedMedia } from "@/utils/save-generated-media";
import { uploadMediaFile } from "@/utils/upload-session";

export const useUpdateMedia = (id: Accessor<number | undefined>) => {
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
	const [getPosterId, setPosterId] = createSignal<number | null | undefined>(
		undefined,
	);
	const [getFocalPoint, setFocalPoint] = createSignal<
		MediaImageMeta["focalPoint"] | undefined
	>(undefined);
	const [getUploadErrors, setUploadErrors] = createSignal<ErrorResponse>();
	const [getUploadLoading, setUploadLoading] = createSignal<boolean>(false);
	const [getUploadProgress, setUploadProgress] = createSignal<number>(0);

	// -------------------------
	// Mutations
	const updateSingle = api.media.useUpdateSingle();
	const createUploadSession = api.media.useCreateUploadSession();

	// -------------------------
	// Functions
	const uploadFile = async (file: File, trackAsPrimary = true) => {
		try {
			setUploadLoading(true);
			setUploadProgress(0);
			const uploadRes = await uploadMediaFile({
				file,
				scope: `media:update:${id() ?? "unknown"}:${getPublic()}`,
				start: () =>
					createUploadSession.action.mutate({
						body: {
							fileName: file.name,
							mimeType: file.type,
							size: file.size,
							public: getPublic(),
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
	const saveGeneratedFile = async (requestId: string) => {
		setUploadLoading(true);
		const key = await saveGeneratedMedia({
			requestId,
			public: getPublic(),
			onError: (error) => setUploadErrors(error),
		});
		setUploadLoading(false);
		if (key) setKey(key);
		return key;
	};
	const updateMedia = async (
		file: File | null,
		imageMeta: ImageMeta | null,
		options?: {
			type: MediaType;
			origin?: Media["origin"];
			aiGenerationRequestId?: string;
			crop?: {
				file: File;
				state: MediaCropState;
				imageMeta: ImageMeta | null;
				focalPoint?: MediaImageMeta["focalPoint"];
			} | null;
		},
	): Promise<boolean> => {
		//* callers often set fields just before saving, and reads only show those writes once they're flushed
		flush();
		if (!id()) return false;

		let fileKey = getKey();
		const mediaType = options?.type ?? "unknown";
		const videoMeta =
			file && mediaType === "video" ? await getVideoMeta(file) : null;
		const audioMeta =
			file && mediaType === "audio" ? await getAudioMeta(file) : null;

		if (file) {
			const uploadFileRes = options?.aiGenerationRequestId
				? await saveGeneratedFile(options.aiGenerationRequestId)
				: await uploadFile(file);
			if (!uploadFileRes) return false;
			fileKey = uploadFileRes;
		}
		const cropKey = options?.crop
			? await uploadFile(options.crop.file, false)
			: undefined;
		if (options?.crop && !cropKey) return false;
		await updateSingle.action.mutate({
			id: id() as number,
			body: {
				key: fileKey,
				fileName: file?.name,
				title: getTitle(),
				alt: mediaType === "image" ? getAlt() : undefined,
				description:
					mediaType === "video" || mediaType === "audio"
						? getDescription()
						: undefined,
				summary: mediaType === "document" ? getSummary() : undefined,
				transcript: mediaType === "audio" ? getTranscript() : undefined,
				origin: file ? (options?.origin ?? "human") : options?.origin,
				aiGenerationRequestId: options?.aiGenerationRequestId,
				folderId: getFolderId() ?? null,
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
				focalPoint: mediaType === "image" ? getFocalPoint() : undefined,
				blurHash: mediaType === "image" ? imageMeta?.blurHash : undefined,
				averageColor:
					mediaType === "image" ? imageMeta?.averageColor : undefined,
				base64: mediaType === "image" ? imageMeta?.base64 : undefined,
				isDark: mediaType === "image" ? imageMeta?.isDark : undefined,
				isLight: mediaType === "image" ? imageMeta?.isLight : undefined,
				public: getPublic(),
				posterId: mediaType === "video" ? getPosterId() : undefined,
				crop:
					options?.type === "image" && options?.crop === null
						? null
						: options?.type === "image" && options?.crop && cropKey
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
			},
		});

		return true;
	};

	// -------------------------
	// Memos
	const isLoading = createMemo(() => {
		return (
			updateSingle.action.isPending ||
			createUploadSession.action.isPending ||
			getUploadLoading()
		);
	});
	const errors = createMemo(() => {
		return (
			updateSingle.errors() || createUploadSession.errors() || getUploadErrors()
		);
	});

	// -------------------------
	// Return
	return {
		updateMedia,
		setTitle,
		setAlt,
		setDescription,
		setSummary,
		setTranscript,
		setFolderId,
		setPublic,
		setPosterId,
		setFocalPoint,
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
			posterId: getPosterId,
			focalPoint: getFocalPoint,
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
			setPosterId(undefined);
			setFocalPoint(undefined);
			setUploadErrors();
			setUploadProgress(0);
			updateSingle.reset();
		},
	};
};
