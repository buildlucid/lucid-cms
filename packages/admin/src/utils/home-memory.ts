import userStore from "@/store/userStore/userStore";

const STORAGE_KEY = "lucid_home_overview";

type HomeMemory = {
	/** Whose overview this was, as another person on the device may see different widgets. */
	userId: number;
	/** The widgets that were available, by key. */
	widgets?: string[];
	/** How many rows each widget's list held, by widget key. */
	rows: Record<string, number>;
};

let memory: HomeMemory | undefined;
let restored = false;

//* storage can be blocked or hold something unexpected, and the memory is only a hint
const restore = (): HomeMemory | undefined => {
	const userId = userStore.get.user?.id;
	if (userId === undefined) return undefined;

	if (!restored) {
		restored = true;
		try {
			const stored: unknown = JSON.parse(
				localStorage.getItem(STORAGE_KEY) ?? "null",
			);
			if (
				typeof stored === "object" &&
				stored !== null &&
				"userId" in stored &&
				typeof stored.userId === "number" &&
				"rows" in stored &&
				typeof stored.rows === "object" &&
				stored.rows !== null
			) {
				memory = {
					userId: stored.userId,
					widgets:
						"widgets" in stored && Array.isArray(stored.widgets)
							? stored.widgets.filter((key) => typeof key === "string")
							: undefined,
					rows: Object.fromEntries(
						Object.entries(stored.rows).filter(
							(entry): entry is [string, number] =>
								typeof entry[1] === "number",
						),
					),
				};
			}
		} catch {}
	}

	return memory?.userId === userId ? memory : undefined;
};

const remember = (update: (current: HomeMemory) => HomeMemory) => {
	const userId = userStore.get.user?.id;
	if (userId === undefined) return;

	memory = update(restore() ?? { userId, rows: {} });
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
	} catch {}
};

/** Remembers visible widgets and row counts per user to size the next loading state. */
const homeMemory = {
	/** How many rows a widget's list held last time, or undefined on a first visit. */
	rows: (widgetKey: string) => restore()?.rows[widgetKey],
	rememberRows: (widgetKey: string, count: number) => {
		if (restore()?.rows[widgetKey] === count) return;
		remember((current) => ({
			...current,
			rows: { ...current.rows, [widgetKey]: count },
		}));
	},
	/** The widgets that were available last time, or undefined on a first visit. */
	widgets: () => restore()?.widgets,
	rememberWidgets: (keys: string[]) => {
		const widgets = restore()?.widgets;
		if (
			widgets?.length === keys.length &&
			widgets.every((key, index) => key === keys[index])
		) {
			return;
		}
		remember((current) => ({ ...current, widgets: keys }));
	},
};

export default homeMemory;
