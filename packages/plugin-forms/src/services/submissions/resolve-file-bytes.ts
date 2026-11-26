import { uploads } from "../../constants.js";
import type { FormSettings } from "../../types.js";
import resolveMaxBytes from "./resolve-max-bytes.js";

/**
 * The room a submission's files may take: each file field's files at their largest, capped at
 * `uploads.maxSubmissionFiles` uploads. None when the form takes no files or wasn't found.
 */
const resolveFileBytes = (form: FormSettings | null, uploadBytes: number) => {
	if (form === null) return 0;

	let bytes = 0;
	for (const field of form.fields) {
		if (field.control !== "file") continue;
		bytes += field.maxFiles * resolveMaxBytes(field, uploadBytes);
	}

	return Math.min(bytes, uploadBytes * uploads.maxSubmissionFiles);
};

export default resolveFileBytes;
