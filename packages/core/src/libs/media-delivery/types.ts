import type {
	MediaAdapterData,
	MediaHdr,
	MediaType,
} from "../../types/response.js";
import type { ServiceContext } from "../../utils/services/types.js";
import type { AdapterLifecycleContext } from "../runtime/types.js";

/** Image transformation request. Supported options depend on the delivery adapter. */
export type MediaTransformationOptions = {
	/** Target width in pixels. */
	width?: number;
	/** Target height in pixels. */
	height?: number;
	fit?: "cover" | "contain" | "fill" | "inside" | "outside";
	/** Normalized crop focus coordinates from 0 to 1. */
	focalPoint?: { x: number; y: number };
	format?: "webp" | "avif" | "jpeg" | "png";
	/** Output quality from 1 to 100. */
	quality?: number;
	/** Clockwise rotation in degrees. */
	rotate?: 0 | 90 | 180 | 270;
};

/** Return processed: false to leave the original image unchanged, or provide the processed bytes and file metadata. */
export type MediaDeliveryProcessResult =
	| {
			processed: false;
	  }
	| {
			processed: true;
			/** The processed image's bytes. */
			buffer: Uint8Array;
			mimeType: string;
			size: number;
			extension: string;
			/** Whether Lucid may cache these processed bytes in media storage. */
			shouldStore: boolean;
	  };

export type MediaDeliveryProcessImageParams = {
	/** The original image's bytes. Read it at most once. */
	stream: ReadableStream<Uint8Array>;
	options: MediaTransformationOptions;
	/** HDR encoding used to preserve gain maps or tone-map PQ and HLG. */
	hdr: MediaHdr | null;
};

/** Returns the processed image, or `{ processed: false }` to serve the original. Throw a LucidError to fail. */
export type MediaDeliveryServiceProcessImage = (
	context: ServiceContext,
	params: MediaDeliveryProcessImageParams,
) => Promise<MediaDeliveryProcessResult>;

export type MediaDeliveryFile = {
	/** The media's lasting identity, which its Lucid URL is built from. */
	uid: string;
	/** Where the current file is stored, which changes when it is replaced. */
	key: string;
	fileName: string | null;
	type: MediaType;
	mimeType: string;
	extension: string;
	width: number | null;
	height: number | null;
	duration: number | null;
	focalPoint: { x: number; y: number } | null;
	/** HDR encoding, or null for non-HDR files. */
	hdr: MediaHdr | null;
	/** Whether anyone may fetch the file. Private files stay behind Lucid's access checks. */
	public: boolean;
	storage: {
		adapterKey: string;
		adapterData: MediaAdapterData | null;
	};
};

export type MediaDeliveryResolveFileParams = {
	/** Lucid's base URL, such as `https://cms.example.com`. */
	url: string;
	file: MediaDeliveryFile;
	/** The validated Lucid preset name, when the transformation came from one. */
	preset?: string;
	transformation?: MediaTransformationOptions;
};

/** Serve through Lucid, use an external URL, or report that the requested file is unsupported. */
export type MediaDeliveryFileResolution =
	| { type: "lucid" }
	| { type: "external"; url: string }
	| { type: "unsupported" };

/**
 * Use a direct URL for a public file or a source name of up to 64 characters.
 * Lucid checks access before passing a named source to redirect.
 */
export type MediaDeliveryLocation = { url: string } | { source: string };

export type MediaDeliveryVideoSource = MediaDeliveryLocation & {
	mimeType: string;
	kind: "progressive" | "hls" | "dash";
};

export type MediaDeliveryVideo = {
	sources: MediaDeliveryVideoSource[];
};

export type MediaDeliveryResolveFile = (
	context: ServiceContext,
	params: MediaDeliveryResolveFileParams,
) => MediaDeliveryFileResolution;

export type MediaDeliveryResolveVideoParams = {
	/** Lucid's base URL, such as `https://cms.example.com`. */
	url: string;
	file: MediaDeliveryFile;
};

/** Return playback sources, or null when video delivery is unsupported. */
export type MediaDeliveryResolveVideo = (
	context: ServiceContext,
	params: MediaDeliveryResolveVideoParams,
) => MediaDeliveryVideo | null;

export type MediaDeliveryRedirectParams = {
	/** Lucid's base URL, such as `https://cms.example.com`. */
	url: string;
	file: MediaDeliveryFile;
	/** The name from a `{ source }` location, or undefined for the file itself. */
	source?: string;
};

/**
 * Return the URL to send an allowed CDN request to, such as a signed provider URL, or null to
 * stream the file through Lucid. A `source` this doesn't recognize should return null.
 */
export type MediaDeliveryRedirect = (
	context: ServiceContext,
	params: MediaDeliveryRedirectParams,
) => string | null | Promise<string | null>;

export type MediaDeliveryResolveResponseDataParams = {
	/** Lucid's base URL, such as `https://cms.example.com`. */
	url: string;
	file: MediaDeliveryFile;
};

/** Return only public JSON-safe provider metadata for content API responses. */
export type MediaDeliveryResolveResponseData = (
	context: ServiceContext,
	params: MediaDeliveryResolveResponseDataParams,
) => MediaAdapterData | null;

/** Factory that returns a configured adapter, synchronously or asynchronously. */
export type MediaDeliveryAdapter<T = undefined> = T extends undefined
	? () => MediaDeliveryAdapterInstance | Promise<MediaDeliveryAdapterInstance>
	: (
			options: T,
		) => MediaDeliveryAdapterInstance | Promise<MediaDeliveryAdapterInstance>;

/** Adapter contract used by Lucid. Use the context supplied to each operation for current request and transaction state. */
export type MediaDeliveryAdapterInstance = {
	/** The adapter type. */
	type: "media-delivery-adapter";
	/** Identifies the adapter, such as `sharp`. Lowercase kebab-case. */
	key: string;
	lifecycle?: {
		init?: (context: AdapterLifecycleContext) => Promise<void>;
		destroy?: (context: AdapterLifecycleContext) => Promise<void>;
	};
	/** Resolve whether a public file is served by Lucid or an external provider. */
	resolveFile: MediaDeliveryResolveFile;
	/** Process an image when the resolved URL uses Lucid's CDN. */
	processImage?: MediaDeliveryServiceProcessImage;
	/** Returns playback sources. Private files must use named sources. */
	resolveVideo?: MediaDeliveryResolveVideo;
	/** Return explicitly public, JSON-safe adapter data for content consumers. */
	resolveResponseData?: MediaDeliveryResolveResponseData;
	/** Answer allowed CDN requests with a redirect instead of streaming the file. */
	redirect?: MediaDeliveryRedirect;
};

/**
 * Delivery on `context.mediaDelivery`: the delivery adapter, answered first by storage adapters
 * for their own files.
 */
export type ResolvedMediaDelivery = MediaDeliveryAdapterInstance & {
	/** The origin of the CDN in front of Lucid, which public media URLs use. Unset, they use Lucid's own. */
	publicUrl?: string;
};

/** Delivery a storage adapter gives for the files it holds, used before the delivery adapter. */
export type MediaStorageAdapterDelivery = Partial<
	Pick<
		MediaDeliveryAdapterInstance,
		"resolveFile" | "resolveVideo" | "resolveResponseData" | "redirect"
	>
>;
