import type { MetadataSettings } from "./types";

const removedKinds = (settings: MetadataSettings) =>
	(Object.keys(settings) as Array<keyof MetadataSettings>).filter(
		(kind) => settings[kind] === "remove",
	);

export default removedKinds;
