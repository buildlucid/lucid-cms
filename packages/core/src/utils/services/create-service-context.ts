import createLucidDatabase from "../../libs/db/create-lucid-database.js";
import { passthroughEmailAdapterInstance } from "../../libs/email/adapters/passthrough.js";
import { createTranslator } from "../../libs/i18n/index.js";
import passthroughKvAdapter from "../../libs/kv/adapters/passthrough.js";
import passthroughMediaDeliveryAdapter from "../../libs/media-delivery/adapters/passthrough.js";
import combineMediaDelivery from "../../libs/media-delivery/combine-delivery.js";
import inlineQueueAdapter from "../../libs/queue/adapters/inline.js";
import type { CreateServiceContextOptions, ServiceContext } from "./types.js";

/**
 * Internal helper for building service contexts outside the HTTP request pipeline.
 * HTTP service contexts resolve request metadata and locale from the Hono context.
 */
const createServiceContext = (
	options: CreateServiceContextOptions,
): ServiceContext => {
	const locale = options.config.translations.defaultLocale;

	return {
		db:
			options.db ??
			createLucidDatabase({
				client: options.database.client,
				adapter: options.config.db,
				collections: options.config.collections,
				tables: options.config.tables,
			}),
		config: options.config,
		env: options.env ?? null,
		runtimeContext: options.runtimeContext,
		queue: options.queue ?? inlineQueueAdapter(),
		kv: options.kv ?? passthroughKvAdapter(),
		mediaStorage: options.mediaStorage ?? [],
		mediaDelivery:
			options.mediaDelivery ??
			combineMediaDelivery(
				passthroughMediaDeliveryAdapter(),
				options.mediaStorage ?? [],
				options.cdn?.url,
			),
		email: options.email ?? passthroughEmailAdapterInstance,
		captcha: options.captcha ?? null,
		cdn: options.cdn ?? null,
		agentRunner: options.agentRunner ?? null,
		translate: createTranslator({
			store: options.translationStore,
			locale,
		}),
		request: {
			url: options.request?.url ?? options.config.url,
			ipAddress: options.request?.ipAddress ?? null,
			locale,
		},
	};
};

export default createServiceContext;
