import { Hono } from "hono";
import type { LucidHonoGeneric } from "../../../../../types/hono.js";
import accountRoutes from "./account.routes.js";
import agentRoutes from "./agent.routes.js";
import aiRoutes from "./ai.routes.js";
import authRoutes from "./auth.routes.js";
import captchaRoutes from "./captcha.routes.js";
import collectionRoutes from "./collections.routes.js";
import connectionRoutes from "./connection.routes.js";
import contentRoutes from "./content/index.js";
import deploysRoutes from "./deploys.routes.js";
import diagnosticsRoutes from "./diagnostics.routes.js";
import documentRoutes from "./documents.routes.js";
import emailRoutes from "./emails.routes.js";
import i18nRoutes from "./i18n.routes.js";
import integrationRoutes from "./integrations.routes.js";
import jobsRoutes from "./jobs.routes.js";
import localeRoutes from "./locales.routes.js";
import mediaRoutes from "./media.routes.js";
import notificationsRoutes from "./notifications.routes.js";
import permissionRoutes from "./permissions.routes.js";
import requestsRoutes from "./requests.routes.js";
import reviewRoutes from "./review.routes.js";
import roleRoutes from "./roles.routes.js";
import settingsRoutes from "./settings.routes.js";
import shareRoutes from "./share.routes.js";
import transferRoutes from "./transfer.routes.js";
import translationRoutes from "./translations.routes.js";
import userRoutes from "./users.routes.js";

const routes = new Hono<LucidHonoGeneric>()
	.route("/auth", authRoutes)
	.route("/ai", aiRoutes)
	.route("/agent", agentRoutes)
	.route("/account", accountRoutes)
	.route("/captcha", captchaRoutes)
	.route("/integrations", integrationRoutes)
	.route("/collections", collectionRoutes)
	.route("/connection", connectionRoutes)
	.route("/deploys", deploysRoutes)
	.route("/diagnostics", diagnosticsRoutes)
	.route("/documents", documentRoutes)
	.route("/emails", emailRoutes)
	.route("/i18n", i18nRoutes)
	.route("/jobs", jobsRoutes)
	.route("/locales", localeRoutes)
	.route("/notifications", notificationsRoutes)
	.route("/permissions", permissionRoutes)
	.route("/requests", requestsRoutes)
	.route("/review", reviewRoutes)
	.route("/settings", settingsRoutes)
	.route("/roles", roleRoutes)
	.route("/transfer", transferRoutes)
	.route("/translations", translationRoutes)
	.route("/users", userRoutes)
	.route("/media", mediaRoutes)
	.route("/share", shareRoutes)
	.route("/content", contentRoutes);

export default routes;
