import { createFactory } from "hono/factory";
import constants from "../../../../constants/constants.js";
import { controllerSchemas } from "../../../../schemas/jobs.js";
import { jobServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import { Permissions } from "../../../permission/definitions.js";
import authenticate from "../../middleware/authenticate.js";
import permissions from "../../middleware/permissions.js";
import rateLimiter from "../../middleware/rate-limiter.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const triggerScheduleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Enqueues one registered job schedule immediately.",
		tags: ["jobs"],
		summary: "Trigger Job Schedule",
		responses: openApi.responses({
			dataSchema: controllerSchemas.triggerSchedule.response,
		}),
		parameters: openApi.parameters({ headers: { csrf: true } }),
		requestBody: openApi.requestBody(controllerSchemas.triggerSchedule.body),
	})),
	validateCsrf(),
	authenticate(),
	rateLimiter({
		mode: "user",
		limit: constants.rateLimit.scopes.sensitive.limit,
		scope: constants.rateLimit.scopes.sensitive.scopeKey,
		windowMs: 60_000,
	}),
	permissions([Permissions.JobsRun]),
	validate("json", controllerSchemas.triggerSchedule.body),
	async (c) => {
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const result = await serviceWrapper(jobServices.triggerSchedule, {
			transaction: true,
			defaultError: {
				type: "basic",
				message: copy("server:core.jobs.schedule.trigger.failed"),
			},
		})(context, {
			scheduleKey: body.scheduleKey,
			userId: c.get("auth").id,
		});
		if (result.error) throw new LucidError(result.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: result.data }));
	},
);

export default triggerScheduleController;
