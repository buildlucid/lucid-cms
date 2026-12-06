import type { ServiceContext } from "../../../utils/services/types.js";
import mediaFormatter from "../../formatters/media.js";
import type { MediaRefData, MediaRefResolveInput } from "./types.js";

const formatMediaRefs = (
	context: ServiceContext,
	rows: MediaRefData,
	format: MediaRefResolveInput["format"],
) =>
	rows.map((media) =>
		mediaFormatter.formatSingle({
			media,
			options: {
				host: format.host,
				context,
				defaultLocale: format.defaultLocale,
				locales: format.locales,
			},
		}),
	);

export default formatMediaRefs;
