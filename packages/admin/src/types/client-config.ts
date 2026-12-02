/** Config explicitly exposed to all admin components, including public routes. */
export type AdminClientConfig = {
	readonly brand: {
		readonly name: string;
	};
	/** Whether Home can open on the agent's chat box. */
	readonly agentHomescreen: boolean;
	/** Configured deploy keys for permission checks. Empty hides deploy controls. */
	readonly deploys: readonly string[];
	readonly media: {
		/** Metadata settings applied before browser uploads. */
		readonly metadata: Readonly<
			Record<
				"location" | "serialNumbers" | "dateTaken" | "people",
				"keep" | "remove"
			>
		>;
	};
};
