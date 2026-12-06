import {
	defineRoute,
	formatApiResponse,
	LucidError,
	middleware,
	openApi,
} from "@lucidcms/core";
import {
	MAINTENANCE_RATE_LIMIT,
	MAINTENANCE_RATE_LIMIT_WINDOW_MS,
	REBUILD_PATHS_ROUTE,
} from "../constants.js";
import type { RebuildPathsJob } from "../jobs/rebuild-paths.js";
import { controllerSchemas } from "../schema/maintenance.js";

/** Queues the job rebuilding page paths, for the Operations page tile. */
const rebuildPathsRoute = (job: RebuildPathsJob) =>
	defineRoute({
		method: "post",
		path: REBUILD_PATHS_ROUTE,
		schema: controllerSchemas.rebuildPaths,
		middleware: [
			middleware.validateCsrf(),
			middleware.authenticate(),
			middleware.rateLimiter({
				mode: "user",
				scope: "pages-rebuild-paths",
				limit: MAINTENANCE_RATE_LIMIT,
				windowMs: MAINTENANCE_RATE_LIMIT_WINDOW_MS,
			}),
			middleware.permissions(["settings:update"]),
		],
		docs: {
			description:
				"Queue a job that recalculates every page's path from its parents, route segments and slug, in latest and each environment. Nothing changes if a rebuilt path would clash with another page's.",
			tags: ["pages-plugin"],
			summary: "Rebuild Page Paths",
			responses: openApi.responses({
				status: 202,
				dataSchema: controllerSchemas.rebuildPaths.response,
			}),
			parameters: openApi.parameters({ headers: { csrf: true } }),
		},
		handler: async ({ hono, toolkit }) => {
			const queued = await toolkit.jobs.enqueueSingle({
				job,
				payload: null,
				actor: { type: "user", userId: hono.get("auth").id },
			});
			if (queued.error) throw new LucidError(queued.error);

			hono.status(202);
			return hono.json(
				formatApiResponse(hono, { data: { jobId: queued.data.jobId } }),
			);
		},
	});

export default rebuildPathsRoute;
