import type { AdminClientConfig } from "@/types/client-config";

/** Metadata settings from `media.metadata`. */
export type MetadataSettings = AdminClientConfig["media"]["metadata"];

/** Reads an editable copy of up to `length` bytes from `start`. */
export type ReadBytes = (
	start: number,
	length: number,
) => Promise<Uint8Array<ArrayBuffer>>;

/** Bytes that replace the same length at `offset`. */
export type Patch = {
	offset: number;
	bytes: Uint8Array<ArrayBuffer>;
};

/** Blanks selected metadata in place and reports whether it changed. */
export type Blank = (
	data: Uint8Array,
	settings: MetadataSettings,
	/** Names of the people tagged in the photo, when they're kept outside this block. */
	people?: ReadonlySet<string>,
) => boolean;
