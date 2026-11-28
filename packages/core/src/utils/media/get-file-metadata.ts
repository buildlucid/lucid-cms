import mime from "mime";
import type { MediaType } from "../../exports/types.js";
import type { ServiceResponse } from "../services/types.js";
import getMediaType from "./get-media-type.js";

export type FileMetadata = {
	mimeType: string;
	type: MediaType;
	extension: string;
};

/**
 * Gets the metadata for a file.
 */
const getFileMetadata = async (props: {
	mimeType: string | null;
	fileName: string;
}): ServiceResponse<FileMetadata> => {
	const fallbackMimeType = "application/octet-stream";
	const fileNameExtension =
		props.fileName.split(".").pop()?.toLowerCase() || "";
	const hinted = props.mimeType?.toLowerCase().split(";")[0]?.trim() || null;
	//* a generic hint says nothing, so a known extension decides the type, and with it the storage and limit
	let mimeType =
		hinted === fallbackMimeType && mime.getType(fileNameExtension)
			? null
			: hinted;
	let extension = mime.getExtension(mimeType || "") || fileNameExtension;

	if (mimeType === undefined || mimeType === null) {
		mimeType = mime.getType(fileNameExtension || extension);
	}
	if (mimeType === "application/mp4") {
		mimeType = "video/mp4";
	}
	//* Windows reports CSV files as Excel spreadsheets when Excel is installed
	if (mimeType === "application/vnd.ms-excel" && fileNameExtension === "csv") {
		mimeType = "text/csv";
		extension = "csv";
	}
	if (mimeType === undefined || mimeType === null) {
		mimeType = fallbackMimeType;
	}
	//* the name's own extension wins when it means the same type, so `song.mp3` keeps `mp3`, not `mpga`
	if (fileNameExtension && mime.getType(fileNameExtension) === mimeType) {
		extension = fileNameExtension;
	}
	if (!extension) {
		extension = mime.getExtension(mimeType) || "bin";
	}

	const type = getMediaType(mimeType);

	return {
		error: undefined,
		data: {
			mimeType,
			type,
			extension,
		},
	};
};

export default getFileMetadata;
