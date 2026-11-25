import type { FormsBuilderOptionsInternal } from "../parse-plugin-options.js";

/**
 * Whether websites may be given builder forms from a version: the plugin's default one, or any of
 * the collection's environments. Others, such as latest, hold forms that aren't published yet.
 */
const isPublicVersion = (
	builder: FormsBuilderOptionsInternal,
	version: string,
): boolean =>
	version === builder.version ||
	(builder.publishing?.environments ?? []).some(
		(environment) => environment.key === version,
	);

export default isPublicVersion;
