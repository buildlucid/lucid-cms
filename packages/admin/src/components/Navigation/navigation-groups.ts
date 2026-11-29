import type { Collection } from "@lucidcms/types";
import type { AdminRouteNavigation } from "@/extensions/types/navigation";
import type { AdminRoute } from "@/extensions/types/route";

type NavigationItem<TCollection = Collection> = { order?: number } & (
	| { kind: "collection"; collection: TCollection }
	| {
			kind: "route";
			key: string;
			path: string;
			navigation: AdminRouteNavigation;
	  }
);
export type NavigationGroup<TCollection = Collection> = {
	key: string;
	label: AdminRouteNavigation["label"] | null;
	items: NavigationItem<TCollection>[];
};

/** Keeps explicit orders first and preserves registration order for ties. */
const compareOrder = (a: { order?: number }, b: { order?: number }) => {
	if (a.order === b.order) return 0;
	if (a.order === undefined) return 1;
	if (b.order === undefined) return -1;
	return a.order - b.order;
};

/**
 * Groups collections and routes without loading route components.
 * Sorts links by order, then groups by their first link. Ties and unordered links keep registration order.
 */
export const getNavigationGroups = <
	TCollection extends Pick<Collection, "group">,
>(options: {
	collections: TCollection[];
	routes: Pick<AdminRoute, "key" | "path" | "navigation">[];
	collectionsLabel: string;
	extensionsLabel: string;
}) => {
	const groups = new Map<string, NavigationGroup<TCollection>>();
	const add = (
		group: Omit<NavigationGroup, "items">,
		item: NavigationItem<TCollection>,
	) => {
		const existing = groups.get(group.key);
		if (existing) {
			existing.label ??= group.label;
			existing.items.push(item);
		} else {
			groups.set(group.key, { ...group, items: [item] });
		}
	};

	for (const collection of options.collections) {
		const group = collection.group ?? {
			key: "lucid:collections",
			label: options.collectionsLabel,
			order: null,
		};
		add(
			{ key: group.key, label: group.label },
			{ kind: "collection", collection, order: group.order ?? undefined },
		);
	}
	for (const route of options.routes) {
		const navigation = route.navigation;
		if (!navigation) continue;
		const group =
			typeof navigation.group === "string"
				? { key: navigation.group }
				: (navigation.group ?? {
						key: "extensions",
						label: options.extensionsLabel,
					});
		add(
			{ key: group.key, label: group.label ?? null },
			{
				kind: "route",
				key: route.key,
				path: route.path,
				navigation,
				order: navigation.order,
			},
		);
	}

	return [...groups.values()]
		.map((group) => ({ ...group, items: group.items.sort(compareOrder) }))
		.sort((a, b) => compareOrder(a.items[0], b.items[0]));
};
