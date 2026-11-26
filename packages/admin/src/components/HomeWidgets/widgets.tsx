import type { Collection, Permission } from "@types";
import type { Component } from "solid-js";
import { homeSlots } from "virtual:lucid-admin";
import AdminExtensionBoundary from "@/components/AdminExtensionBoundary/AdminExtensionBoundary";
import { homeWidgetSizes } from "@/components/HomeWidgets/constants";
import type { HomeWidgetSize } from "@/components/HomeWidgets/types";
import { Permissions } from "@/constants/permissions";
import siteStore from "@/store/siteStore/siteStore";
import userStore from "@/store/userStore/userStore";
import T from "@/translations";
import { getAgentAccess } from "@/utils/agent-access";
import helpers from "@/utils/helpers";
import { getReadableCollections } from "@/utils/home-widgets";
import AgentActivityWidget from "./AgentActivityWidget";
import AiCreditsWidget from "./AiCreditsWidget";
import CollectionsWidget from "./CollectionsWidget";
import NotificationsWidget from "./NotificationsWidget";
import ReviewWidget from "./ReviewWidget";
import StorageWidget from "./StorageWidget";

/** What availability checks can read besides the user's permissions. */
export type HomeWidgetContext = {
	/** Undefined until collections load. */
	collections: Collection[] | undefined;
};

/** A built-in or plugin widget, ready for the Home overview. */
export type HomeWidget = {
	key: string;
	/** Higher priorities come first in the default layout. */
	priority: number;
	label: () => string;
	description: () => string | undefined;
	size: HomeWidgetSize;
	sizes: readonly HomeWidgetSize[];
	/** Starts hidden until the user adds it. */
	hidden: boolean;
	available: (context: HomeWidgetContext) => boolean;
	component: Component<{ size: HomeWidgetSize }>;
};

const can = (permission: Permission) =>
	userStore.get.hasPermission([permission]).all;

//* what needs the user comes first, then where they work, then usage. Priorities leave room for
//* plugins to sit between built-ins, and the default sizes pair up to fill each row
const builtInWidgets: HomeWidget[] = [
	{
		key: "lucid.review",
		priority: 110,
		label: () => T()("home.widget.review.label"),
		description: () => T()("home.widget.review.description"),
		size: "lg",
		sizes: ["md", "lg", "full"],
		hidden: false,
		//* any collection they can read and take part in: one they publish from, request new documents in, propose changes to or review
		available: (context) =>
			(context.collections ?? []).some(
				(collection) =>
					userStore.get.hasPermission([collection.permissions.read]).all &&
					(collection.publishing.environments.length > 0 ||
						userStore.get.hasPermission([
							collection.permissions.update,
							collection.permissions.updateRequest,
							collection.permissions.review,
						]).some ||
						(collection.mode === "multiple" &&
							userStore.get.hasPermission([
								collection.permissions.create,
								collection.permissions.createRequest,
							]).some)),
			),
		component: ReviewWidget,
	},
	{
		key: "lucid.notifications",
		priority: 100,
		label: () => T()("home.widget.notifications.label"),
		description: () => T()("home.widget.notifications.description"),
		size: "sm",
		sizes: homeWidgetSizes,
		hidden: false,
		available: () => true,
		component: NotificationsWidget,
	},
	{
		key: "lucid.agentActivity",
		priority: 90,
		label: () => T()("home.widget.agent.label"),
		description: () => T()("home.widget.agent.description"),
		size: "md",
		sizes: homeWidgetSizes,
		hidden: false,
		available: () => getAgentAccess().all.length > 0,
		component: AgentActivityWidget,
	},
	{
		key: "lucid.collections",
		priority: 80,
		label: () => T()("home.widget.collections.label"),
		description: () => T()("home.widget.collections.description"),
		size: "md",
		sizes: homeWidgetSizes,
		hidden: false,
		available: (context) =>
			getReadableCollections(context.collections ?? []).length > 0,
		component: CollectionsWidget,
	},
	{
		key: "lucid.storage",
		priority: 70,
		label: () => T()("home.widget.storage.label"),
		description: () => T()("home.widget.storage.description"),
		size: "md",
		sizes: ["sm", "md"],
		hidden: false,
		available: () => can(Permissions.SettingsRead),
		component: StorageWidget,
	},
	{
		key: "lucid.aiCredits",
		priority: 60,
		label: () => T()("home.widget.ai.credits.label"),
		description: () => T()("home.widget.ai.credits.description"),
		size: "md",
		sizes: ["sm", "md"],
		hidden: false,
		//* credits come through the Lucid connection, so they need it live
		available: () =>
			can(Permissions.SettingsRead) &&
			siteStore.get.hasAnyAiFeatureEnabled() &&
			siteStore.get.connection?.status === "connected",
		component: AiCreditsWidget,
	},
];

const extensionWidgets = homeSlots.map((entry): HomeWidget => ({
	key: entry.key,
	priority: entry.priority ?? 0,
	label: () => helpers.getLocaleValue({ value: entry.card.label }),
	description: () =>
		entry.card.description
			? helpers.getLocaleValue({ value: entry.card.description })
			: undefined,
	size: entry.card.size ?? "md",
	sizes: entry.card.sizes ?? homeWidgetSizes,
	hidden: entry.card.hidden ?? false,
	available: () =>
		!entry.permission || userStore.get.meetsRequirement(entry.permission),
	component: (props) => (
		<AdminExtensionBoundary name={entry.key} placement="content">
			<entry.component
				slot="home.widget"
				key={entry.key}
				size={props.size}
				options={entry.options}
			/>
		</AdminExtensionBoundary>
	),
}));

/** Every widget in default order. Higher priorities come first and ties keep registration order. */
export const homeWidgets = [...builtInWidgets, ...extensionWidgets].toSorted(
	(a, b) => b.priority - a.priority,
);
