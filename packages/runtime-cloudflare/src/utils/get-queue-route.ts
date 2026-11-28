import type { EnvironmentVariables } from "@lucidcms/core/types";
import constants from "../constants.js";
import isRecord from "./is-record.js";

/** Returns the configured route for a Lucid queue. */
const getQueueRoute = (env: EnvironmentVariables, queue: string) => {
	const routes = env[constants.QUEUE_ROUTES_BINDING];
	const route =
		isRecord(routes) && Object.hasOwn(routes, queue)
			? routes[queue]
			: undefined;
	return typeof route === "string" ? route : undefined;
};

export default getQueueRoute;
