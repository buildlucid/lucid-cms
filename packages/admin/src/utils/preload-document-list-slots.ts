import { documentListSlots } from "virtual:lucid-admin";

/** Preloads document list extensions with the route. Each slot's boundary handles load failures. */
const preloadDocumentListSlots = () =>
	Promise.allSettled(
		documentListSlots.map((entry) => entry.component.preload()),
	);

export default preloadDocumentListSlots;
