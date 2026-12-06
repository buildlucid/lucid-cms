import { produce } from "immer";
import { agentTickJob } from "../../services/agent/jobs/tick.js";
import { createRunScheduledDeployJob } from "../../services/deploys/jobs/run-scheduled.js";
import { startDeployRunJob } from "../../services/deploys/jobs/start-run.js";
import { deploysTickJob } from "../../services/deploys/jobs/tick.js";
import { deployFailedNotification } from "../../services/deploys/notifications/deploy-failed.js";
import { deploySucceededNotification } from "../../services/deploys/notifications/deploy-succeeded.js";
import { dispatchScheduledRequestsJob } from "../../services/requests/jobs/dispatch-scheduled.js";
import type { LucidConfig, ResolvedLucidConfig } from "../../types/config.js";
import LucidError from "../../utils/errors/lucid-error.js";
import { getAgents } from "../agent/registry.js";
import CustomFieldSchema from "../collection/custom-fields/schema.js";
import BrickConfigSchema from "../collection/definitions/brick/schema.js";
import CollectionConfigSchema from "../collection/definitions/collection/schema.js";
import { getFieldSetState } from "../collection/definitions/fields/index.js";
import type DatabaseAdapter from "../db/adapter-base.js";
import createDeployTriggerHooks from "../deploys/trigger-hooks.js";
import getHookKind from "../hooks/get-hook-kind.js";
import { getJobRegistry } from "../jobs/registry.js";
import { initializeLogger } from "../logger/index.js";
import type { LoggerOverride } from "../logger/types.js";
import { getCapabilityRegistry } from "../permission/capabilities.js";
import type { ConfigTransform } from "../runtime/types.js";
import checkAdminRoutes from "./checks/check-admin-routes.js";
import checkAdminSlots from "./checks/check-admin-slots.js";
import checkAgentDefinitions from "./checks/check-agent-definitions.js";
import checkCaptcha from "./checks/check-captcha.js";
import checkCollectionEnvironmentVersionMap from "./checks/check-collection-environment-version-map.js";
import checkCollectionLocalization from "./checks/check-collection-localization.js";
import checkCollectionRouting from "./checks/check-collection-routing.js";
import checkContentRoutes from "./checks/check-content-routes.js";
import checkDeploys from "./checks/check-deploys.js";
import checkDuplicateBuilderKeys from "./checks/check-duplicate-builder-keys.js";
import checkDuplicateFieldKeys from "./checks/check-duplicate-field-keys.js";
import checkFieldConditions from "./checks/check-field-conditions.js";
import checkFieldPermissions from "./checks/check-field-permissions.js";
import checkField from "./checks/check-field.js";
import checkHookEvents from "./checks/check-hook-events.js";
import checkHooks from "./checks/check-hooks.js";
import checkJobDefinitions from "./checks/check-job-definitions.js";
import checkLocales from "./checks/check-locales.js";
import checkMagicLink from "./checks/check-magic-link.js";
import checkNotificationDefinitions from "./checks/check-notification-definitions.js";
import checkRepeaterDepth from "./checks/check-repeater-depth.js";
import checkReservedKeys from "./checks/check-reserved-keys.js";
import checkSiteUrl from "./checks/check-site-url.js";
import checkSkillDefinitions from "./checks/check-skill-definitions.js";
import checkToolDefinitions from "./checks/check-tool-definitions.js";
import checkToolkitDefinitions from "./checks/check-toolkit-definitions.js";
import checkTransferDefinitions from "./checks/check-transfer-definitions.js";
import checkTwoFactor from "./checks/check-two-factor.js";
import ConfigSchema from "./config-schema.js";
import coreJobDefinitions from "./core-job-definitions.js";
import coreNotificationDefinitions from "./core-notification-definitions.js";
import coreTransferDefinitions from "./core-transfer-definitions.js";
import resolveConfig from "./resolve-config.js";

/** Merges config defaults, initializes plugins and validates the resolved config. */
const processConfig = async (
	config: LucidConfig,
	options?: {
		skipValidation?: boolean;
		mode?: "runtime" | "build";
		resolvedDb?: DatabaseAdapter;
		configure?: ConfigTransform;
		logger?: LoggerOverride;
	},
): Promise<ResolvedLucidConfig> => {
	if (Object.hasOwn(config, "db")) {
		throw new LucidError({
			message:
				"Lucid config must not define `config.db`. Move your database adapter to the top-level `db` property passed to defineConfig().",
		});
	}

	if (!options?.resolvedDb) {
		throw new LucidError({
			message:
				"Lucid could not resolve the configured database adapter. Define it via `defineConfig({ db, config })`.",
		});
	}

	let configRes = await resolveConfig(config, {
		...options,
		resolvedDb: options.resolvedDb,
	});
	//* the config's and plugins' own definitions, before Lucid adds its core ones in reserved areas
	const customDefinitions = {
		access: configRes.access,
		jobs: configRes.jobs,
		notifications: configRes.notifications,
	};

	const hasDeploys = configRes.deploys.length > 0;
	const hasAgents = getAgents(configRes).length > 0;
	const hasScheduledRequests = configRes.collections.some(
		(collection) => collection.getData.publishing.scheduling,
	);
	const jobDefinitions = [
		...coreJobDefinitions,
		...(hasAgents ? [agentTickJob] : []),
		...(hasScheduledRequests ? [dispatchScheduledRequestsJob] : []),
		...(hasDeploys ? [deploysTickJob, startDeployRunJob] : []),
		...(configRes.deploys.some((deploy) => deploy.schedule)
			? [createRunScheduledDeployJob(configRes.deploys)]
			: []),
		...configRes.jobs,
	];
	const notificationDefinitions = [
		...coreNotificationDefinitions,
		...(hasDeploys
			? [deployFailedNotification, deploySucceededNotification]
			: []),
		...configRes.notifications,
	];
	const transferDefinitions = [
		...coreTransferDefinitions,
		...configRes.transfers,
	];

	configRes = produce(configRes, (draft) => {
		draft.localization.locales = draft.localization.locales.map((locale) => ({
			...locale,
			direction: locale.direction ?? "ltr",
		}));
		draft.translations.locales = draft.translations.locales.map((locale) => ({
			...locale,
			direction: locale.direction ?? "ltr",
		}));
	});

	configRes = {
		...configRes,
		jobs: jobDefinitions,
		notifications: notificationDefinitions,
		transfers: transferDefinitions,
		hooks: [
			//* optional hooks subscribe to plugins that may not be configured, so ones without a registered event are left out
			...configRes.hooks.filter(
				(hook) =>
					!hook.optional ||
					getHookKind(configRes, hook.service, String(hook.event)) !==
						undefined,
			),
			...createDeployTriggerHooks(configRes.deploys),
		],
	};

	if (!options?.skipValidation) {
		// validate config
		configRes = ConfigSchema.parse(configRes);

		checkAdminSlots(configRes);
		checkAdminRoutes(configRes);
		checkCaptcha(configRes);

		// plugin hook events, before the hooks and deploy triggers that use them
		checkHookEvents(configRes.plugins);
		checkDeploys(configRes);
		checkHooks(configRes);
		checkMagicLink(configRes);
		checkTwoFactor(configRes);

		// project and plugin keys outside Lucid's areas
		checkReservedKeys(customDefinitions);

		// job definitions
		await checkJobDefinitions(configRes.jobs);

		// plugin toolkit definitions
		checkToolkitDefinitions(configRes.plugins);

		// transfer definitions
		checkTransferDefinitions(configRes.transfers);

		checkAgentDefinitions(configRes);
		getCapabilityRegistry(configRes);
		checkToolDefinitions(configRes);
		checkSkillDefinitions(configRes);
		checkNotificationDefinitions(configRes);

		// custom content routes
		checkContentRoutes(configRes);

		// i18n checks
		checkLocales(configRes.localization);
		checkLocales(configRes.translations);
		checkSiteUrl(configRes);

		// create / check job registry
		getJobRegistry(configRes);

		// collection checks
		checkDuplicateBuilderKeys(
			"collections",
			configRes.collections.map((c) => c.getData.key),
		);

		for (const collection of configRes.collections) {
			CollectionConfigSchema.parse(collection.config);
			checkCollectionLocalization(configRes.localization, collection);
			checkCollectionRouting(collection);

			for (const field of collection.flatFields) {
				CustomFieldSchema.parse(field);
				checkField(field, configRes, collection);
			}

			checkDuplicateBuilderKeys(
				"bricks",
				collection.builderBricks.map((b) => b.key),
			);

			checkDuplicateFieldKeys(
				"collection",
				collection.key,
				getFieldSetState(collection).meta.fieldKeys,
			);

			checkFieldConditions("collection", collection.key, collection);
			checkFieldPermissions(collection);

			checkRepeaterDepth(
				"collection",
				collection.key,
				getFieldSetState(collection).meta.repeaterDepth,
			);

			for (const brick of collection.brickInstances) {
				BrickConfigSchema.parse(brick.config);
				for (const field of brick.flatFields) {
					CustomFieldSchema.parse(field);
					checkField(field, configRes, collection);
				}

				checkDuplicateFieldKeys(
					"brick",
					brick.key,
					getFieldSetState(brick).meta.fieldKeys,
				);
				checkFieldConditions("brick", brick.key, brick);
				checkRepeaterDepth(
					"brick",
					brick.key,
					getFieldSetState(brick).meta.repeaterDepth,
				);
			}
		}

		checkCollectionEnvironmentVersionMap(configRes);
	}

	await initializeLogger({
		transport: options?.logger?.transport ?? configRes.logger.transport,
		level: options?.logger?.level ?? configRes.logger.level,
	});

	return configRes;
};

export default processConfig;
