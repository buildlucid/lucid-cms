import { describe, expect, test } from "vitest";
import z from "zod";
import defineJob from "../../jobs/define-job.js";
import defineNotification from "../../notifications/define-notification.js";
import type { AccessGroup } from "../../permission/access-config.js";
import checkReservedKeys from "./check-reserved-keys.js";

const job = (key: string) =>
	defineJob({ key, version: 1, input: z.null(), handler: async () => {} });
const notification = (key: string) =>
	defineNotification({
		key,
		category: { key: "shop", label: "Shop" },
		label: "Shop",
		audience: "recipients",
		data: z.object({}),
		render: () => ({ title: "Shop" }),
	});
const group = (keys: Pick<AccessGroup, "permissions" | "scopes">) => ({
	key: "shop",
	label: "Shop",
	...keys,
});

describe("checkReservedKeys", () => {
	test("accepts keys in the project's and plugins' own areas", () => {
		expect(() =>
			checkReservedKeys({
				access: [
					group({
						permissions: { "shop:read-orders": { label: "Read orders" } },
						scopes: {
							"seo:read-sitemap": { userPermission: null, label: "Sitemap" },
						},
					}),
				],
				jobs: [job("shop:sync-orders")],
				notifications: [notification("shop:order-failed")],
			}),
		).not.toThrow();
	});

	test.each([
		[
			"permission",
			{
				access: [
					group({ permissions: { "users:export": { label: "Export" } } }),
				],
			},
			'Permission "users:export" in access group "shop" starts with "users:"',
		],
		[
			"scope",
			{
				access: [
					group({
						scopes: {
							"documents:export": { userPermission: null, label: "Export" },
						},
					}),
				],
			},
			'Scope "documents:export" in access group "shop" starts with "documents:"',
		],
		[
			"job",
			{ jobs: [job("core:sync-orders")] },
			'Job key "core:sync-orders" starts with "core:"',
		],
		[
			"notification",
			{ notifications: [notification("agents:order-failed")] },
			'Notification key "agents:order-failed" starts with "agents:"',
		],
	])("rejects a %s in an area Lucid owns", (_, definitions, message) => {
		expect(() =>
			checkReservedKeys({
				access: [],
				jobs: [],
				notifications: [],
				...definitions,
			}),
		).toThrow(message);
	});
});
