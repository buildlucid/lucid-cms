import { defineCollection, field } from "@lucidcms/core";
import { afterEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	propagateRouteSegmentUpdates: vi.fn(),
}));

vi.mock("./helpers/propagate-route-segment-updates.js", () => ({
	default: mocks.propagateRouteSegmentUpdates,
}));

import afterUpsertHandler from "./after-upsert-handler.js";

const routeGroup = defineCollection({
	key: "route-group",
	mode: "multiple",
	details: {
		labels: {
			singular: "Route group",
			plural: "Route groups",
		},
	},
	fields: [field.text("route_key")],
});

describe("pages afterUpsert hook", () => {
	afterEach(() => {
		vi.clearAllMocks();
	});

	test("propagates changes from collections used as route segments", async () => {
		mocks.propagateRouteSegmentUpdates.mockResolvedValue({
			error: undefined,
			data: undefined,
		});
		const context = {} as never;
		const options = {
			collections: [
				{
					key: "route-page",
					localized: false,
					segments: [
						{
							relation: "route_group",
							collection: "route-group",
							field: "route_key",
						},
					],
					ui: {
						placement: { at: "end" },
						widths: {
							slug: 6,
							parentPage: 12,
							segments: 12,
						},
					},
					unique: true,
				},
			],
		} as never;

		await afterUpsertHandler(options)({
			context,
			toolkit: {} as never,
			meta: {
				collection: routeGroup,
				collectionKey: "route-group",
				collectionTableNames: {} as never,
				actor: { type: "user", userId: 1 },
				execution: { action: "update", origin: { type: "standard" } },
			},
			data: {
				documentId: 4,
				versionId: 12,
				versionType: "latest",
				bricks: [],
				fields: [{ key: "route_key", type: "text", value: "new-key" }],
			},
		});

		expect(mocks.propagateRouteSegmentUpdates).toHaveBeenCalledWith(context, {
			toolkit: {},
			options,
			targetCollectionKey: "route-group",
			targetDocumentId: 4,
			targetVersionType: "latest",
		});
	});
});
