import logger from "../../logger/index.js";
import type { AdapterKeys, RuntimeSupport } from "../../runtime/types.js";

const featureSupportChecks = (
	adapterKeys: AdapterKeys,
	runtimeSupport: RuntimeSupport | undefined,
) => {
	const issues: Array<{
		type: string;
		key: string;
		level: "unsupported" | "notice";
		message?: string;
	}> = [];

	const checkAdapter = (
		type: string,
		key: string | null,
		adapterType:
			| "databaseAdapter"
			| "queueAdapter"
			| "kvAdapter"
			| "mediaStorageAdapter"
			| "mediaDeliveryAdapter"
			| "emailAdapter",
	) => {
		if (!key) return;

		const unsupportedList = runtimeSupport?.unsupported?.[adapterType] || [];
		const unsupported = unsupportedList.find((item) => item.key === key);

		if (unsupported) {
			issues.push({
				type,
				key,
				level: "unsupported",
				message: unsupported.message,
			});
			return;
		}

		const noticesList = runtimeSupport?.notices?.[adapterType] || [];
		const notice = noticesList.find((item) => item.key === key);

		if (notice) {
			issues.push({
				type,
				key,
				level: "notice",
				message: notice.message,
			});
		}
	};

	checkAdapter("Database", adapterKeys.database, "databaseAdapter");
	checkAdapter("Queue", adapterKeys.queue, "queueAdapter");
	checkAdapter("KV", adapterKeys.kv, "kvAdapter");
	for (const key of adapterKeys.mediaStorage) {
		checkAdapter("Media storage", key, "mediaStorageAdapter");
	}
	checkAdapter(
		"Media delivery",
		adapterKeys.mediaDelivery,
		"mediaDeliveryAdapter",
	);
	checkAdapter("Email", adapterKeys.email, "emailAdapter");

	// log issues based on severity
	for (const issue of issues) {
		const message =
			issue.message || `${issue.key} is not supported on this runtime`;

		const dedupeKey = `runtime-support:${issue.type}:${issue.key}`;
		if (issue.level === "unsupported") {
			logger.error({ dedupeKey, message: `[${issue.type}] ${message}` });
		} else {
			logger.warn({ dedupeKey, message: `[${issue.type}] ${message}` });
		}
	}

	return {
		hasErrors: issues.some((i) => i.level === "unsupported"),
		hasWarnings: issues.some((i) => i.level === "notice"),
		issues,
	};
};

export default featureSupportChecks;
