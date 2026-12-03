import createAgentToolkit from "./agent/index.js";
import createAiToolkit from "./ai/index.js";
import createAuthToolkit from "./auth/index.js";
import createCaptchaToolkit from "./captcha/index.js";
import createCollectionsToolkit from "./collections/index.js";
import createDeploysToolkit from "./deploys/index.js";
import createDocumentsToolkit from "./documents/index.js";
import createEmailToolkit from "./email/index.js";
import createJobsToolkit from "./jobs/index.js";
import createLocalesToolkit from "./locales/index.js";
import createMediaToolkit from "./media/index.js";
import createNotificationsToolkit from "./notifications/index.js";
import createPreviewsToolkit from "./previews/index.js";
import createRedirectsToolkit from "./redirects/index.js";
import createRequestsToolkit from "./requests/index.js";
import createTransferToolkit from "./transfer/index.js";
import type { CoreToolkit, Toolkit, ToolkitContext } from "./types.js";
import createUsersToolkit from "./users/index.js";

/**
 * Creates server helpers bound to a Lucid service context.
 * @remarks Methods return `{ error, data }`; use the Lucid SDK for client-side fetching.
 * Absolute URLs use `config.url`.
 *
 * @example
 * ```ts
 * const toolkit = createToolkit(serviceContext);
 *
 * await toolkit.documents.getMultiple({
 *   collectionKey: "page",
 *   version: "published",
 *   query: {
 *     perPage: 20,
 *   },
 * });
 * ```
 */
const createToolkit = (context: ToolkitContext): Toolkit => {
	const core: CoreToolkit = {
		agent: createAgentToolkit(context),
		ai: createAiToolkit(context),
		auth: createAuthToolkit(context),
		captcha: createCaptchaToolkit(context),
		collections: createCollectionsToolkit(context),
		deploys: createDeploysToolkit(context),
		documents: createDocumentsToolkit(context),
		email: createEmailToolkit(context),
		jobs: createJobsToolkit(context),
		locales: createLocalesToolkit(context),
		media: createMediaToolkit(context),
		notifications: createNotificationsToolkit(context),
		previews: createPreviewsToolkit(context),
		redirects: createRedirectsToolkit(context),
		requests: createRequestsToolkit(context),
		transfer: createTransferToolkit(context),
		users: createUsersToolkit(context),
	};
	const toolkit: Toolkit = { ...core };

	for (const plugin of context.config.plugins) {
		if (!plugin.toolkit) continue;

		const service = plugin.toolkit.create({ context, core });
		if (
			service === null ||
			(typeof service !== "object" && typeof service !== "function") ||
			("then" in service && service.then !== undefined)
		) {
			throw new TypeError(
				`Toolkit service "${plugin.toolkit.key}" from plugin "${plugin.key}" must synchronously return a service object.`,
			);
		}

		Object.defineProperty(toolkit, plugin.toolkit.key, {
			configurable: true,
			enumerable: true,
			writable: true,
			value: service,
		});
	}

	return toolkit;
};

export default createToolkit;
