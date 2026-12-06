import { Cron } from "croner";
import constants from "../../../constants/constants.js";
import type { ResolvedLucidConfig } from "../../../types/config.js";
import getHookKind from "../../hooks/get-hook-kind.js";

//* keys appear in URLs and schedule keys, so they use the shared kebab-case key format
const keyFormat = constants.formats.key;

const isWholeSeconds = (value: number, min: number) =>
	Number.isSafeInteger(value) && value >= min;

const isWebUrl = (value: string) => {
	try {
		const url = new URL(value);
		return url.protocol === "https:" || url.protocol === "http:";
	} catch {
		return false;
	}
};

/** Checks deploy keys, links, providers, triggers, schedules and timings at config time. */
const checkDeploys = (
	config: Pick<ResolvedLucidConfig, "deploys" | "plugins">,
) => {
	const keys = new Set<string>();

	for (const deploy of config.deploys) {
		if (deploy.key.length > 64 || !keyFormat.pattern.test(deploy.key)) {
			throw new Error(`Invalid deploy key "${deploy.key}". ${keyFormat.hint}`);
		}
		if (keys.has(deploy.key)) {
			throw new Error(`Deploy "${deploy.key}" is registered more than once.`);
		}
		keys.add(deploy.key);

		if (
			deploy.provider?.type !== "deploy-provider" ||
			typeof deploy.provider.trigger !== "function"
		) {
			throw new Error(
				`Deploy "${deploy.key}" needs a provider, such as deployWebhook().`,
			);
		}
		if (!keyFormat.pattern.test(deploy.provider.key)) {
			throw new Error(
				`Deploy "${deploy.key}" has an invalid provider key "${deploy.provider.key}". ${keyFormat.hint}`,
			);
		}

		for (const link of deploy.links) {
			if (!isWebUrl(link.url)) {
				throw new Error(
					`Deploy "${deploy.key}" has an invalid link "${link.url}". Use an http or https URL.`,
				);
			}
		}

		for (const trigger of deploy.triggers) {
			if (
				getHookKind(config, trigger.service, String(trigger.event)) !== "effect"
			) {
				throw new Error(
					`Deploy "${deploy.key}" can't trigger on ${trigger.service}.${String(trigger.event)}. Use a hook event that runs after a change, such as documents.afterChange.`,
				);
			}
		}

		if (deploy.schedule !== null) {
			let next: Date | null = null;
			try {
				next =
					deploy.schedule.cron.split(" ").length === 5
						? new Cron(deploy.schedule.cron, {
								timezone: deploy.schedule.timezone,
							}).nextRun()
						: null;
			} catch {
				next = null;
			}
			if (!next) {
				throw new Error(
					`Deploy "${deploy.key}" has an invalid schedule "${deploy.schedule.cron}" (${deploy.schedule.timezone}). Use a five-field cron expression and an IANA timezone.`,
				);
			}
		}

		if (
			!isWholeSeconds(deploy.debounceSeconds, 0) ||
			!isWholeSeconds(deploy.maxWaitSeconds, deploy.debounceSeconds) ||
			!isWholeSeconds(deploy.timeoutSeconds, 60)
		) {
			throw new Error(
				`Deploy "${deploy.key}" needs whole seconds: debounceSeconds of 0 or more, maxWaitSeconds of at least debounceSeconds, and timeoutSeconds of at least 60.`,
			);
		}
	}
};

export default checkDeploys;
