import crypto from "node:crypto";
import { copy } from "../../libs/i18n/index.js";
import type { ServiceResponse } from "../services/types.js";

/** Generates a unique storage key for a new file. Its visibility lives on the media, not the key. */
const generateKey = (props: {
	name: string;
}): Awaited<ServiceResponse<string>> => {
	if (!props.name.trim()) {
		return {
			error: {
				type: "basic",
				name: copy("server:core.media.name.invalid"),
				message: copy("server:core.media.name.invalid"),
				status: 400,
			},
			data: undefined,
		};
	}

	return {
		error: undefined,
		data: crypto.randomUUID().replaceAll("-", ""),
	};
};

export default generateKey;
