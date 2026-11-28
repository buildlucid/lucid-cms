import selectMediaStorageAdapter from "../../../libs/media-storage/select-adapter.js";
import { MediaRepository } from "../../../libs/repositories/index.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import testStorage from "../../media/cli/test-storage.js";
import type { DiagnosticCheckOutcome } from "./types.js";

/**
 * Checks that stored files still have adapters and probes the default adapter with a temporary file.
 * Skips the check when there are no adapters or stored files.
 */
const mediaStorageCheck: ServiceFn<[], DiagnosticCheckOutcome> = async (
	context,
) => {
	//* files stay with the adapter that stored them, so removing it from config leaves them unreachable
	const Media = new MediaRepository(context.db);
	const countsRes = await Media.countByStorageAdapter();
	if (countsRes.error) return countsRes;

	const missing = countsRes.data.filter(
		(row) =>
			!context.mediaStorage.some(
				(adapter) => adapter.key === row.storage_adapter_key,
			),
	);
	const adaptersStep = {
		name: "adapters",
		error:
			missing.length === 0
				? null
				: context.translate(
						"server:core.diagnostics.checks.media.adapters.missing",
						{
							data: {
								adapters: missing
									.map(
										(row) =>
											`${row.storage_adapter_key} (${Number(row.count)})`,
									)
									.join(", "),
							},
						},
					),
	};

	const storage = selectMediaStorageAdapter(context.mediaStorage, "document");
	if (!storage) {
		if (missing.length > 0) {
			return {
				error: undefined,
				data: { adapter: null, steps: [adaptersStep] },
			};
		}
		return {
			error: undefined,
			data: {
				adapter: null,
				steps: [],
				skipped: context.translate(
					"server:core.media.storage.adapter.not.enabled",
				),
			},
		};
	}

	const tested = await testStorage(context);
	if (tested.error) {
		return {
			error: undefined,
			data: {
				adapter: storage.key,
				steps: [
					adaptersStep,
					{
						name: "write",
						error:
							context.translate(tested.error.message) ??
							context.translate("server:core.errors.default.message"),
					},
				],
			},
		};
	}

	return {
		error: undefined,
		data: {
			adapter: tested.data.adapter,
			steps: [adaptersStep, ...tested.data.steps],
		},
	};
};

export default mediaStorageCheck;
