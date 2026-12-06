import type { ResolvedLucidConfig } from "../../types/config.js";
import { LucidError } from "../../utils/errors/index.js";
import type { AgentRunnerInstance } from "../agent/types.js";
import {
	destroyCaptchaAdapter,
	getInitializedCaptchaAdapter,
} from "../captcha/lifecycle.js";
import type { CaptchaAdapterInstance } from "../captcha/types.js";
import {
	destroyCdnAdapter,
	getInitializedCdnAdapter,
} from "../cdn/lifecycle.js";
import type { CdnAdapterInstance } from "../cdn/types.js";
import {
	destroyEmailAdapter,
	getInitializedEmailAdapter,
} from "../email/lifecycle.js";
import type { EmailAdapterInstance } from "../email/types.js";
import { destroyKvAdapter, getInitializedKvAdapter } from "../kv/lifecycle.js";
import type { KvAdapterInstance } from "../kv/types.js";
import combineMediaDelivery from "../media-delivery/combine-delivery.js";
import {
	destroyMediaDeliveryAdapter,
	getInitializedMediaDeliveryAdapter,
} from "../media-delivery/lifecycle.js";
import type {
	MediaDeliveryAdapterInstance,
	ResolvedMediaDelivery,
} from "../media-delivery/types.js";
import {
	destroyMediaStorageAdapters,
	getInitializedMediaStorageAdapters,
} from "../media-storage/lifecycle.js";
import type { ResolvedMediaStorageAdapter } from "../media-storage/types.js";
import {
	destroyQueueAdapter,
	getInitializedQueueAdapter,
} from "../queue/lifecycle.js";
import type { QueueAdapterInstance } from "../queue/types.js";
import type { AdapterRuntimeContext, EnvironmentVariables } from "./types.js";

/** Adapter instances available to Lucid services. */
export type LucidAdapterInstances = {
	queue: QueueAdapterInstance;
	kv: KvAdapterInstance;
	/** Every configured storage adapter, empty when media storage is off. */
	mediaStorage: ResolvedMediaStorageAdapter[];
	/** The delivery adapter, combined with the delivery storage adapters give for their own files. */
	mediaDelivery: ResolvedMediaDelivery;
	email: EmailAdapterInstance;
	captcha: CaptchaAdapterInstance | null;
	/** The CDN in front of Lucid, or `null` when there is none. */
	cdn: CdnAdapterInstance | null;
	/** Runtime-supplied runner, with `null` selecting inline execution. */
	agentRunner: AgentRunnerInstance | null;
};

/** Adapter instances to use instead of their configured equivalents. */
export type LucidAdapterOverrides = Partial<
	Omit<LucidAdapterInstances, "mediaDelivery">
> & {
	mediaDelivery?: MediaDeliveryAdapterInstance;
};

/** Adapter instances a runtime supplies where config has no option for them, which overrides still replace. */
export type LucidAdapterDefaults = Partial<
	Pick<LucidAdapterInstances, "agentRunner">
>;

/** Options for initializing Lucid's configured adapters. */
export type CreateLucidAdaptersOptions = {
	config: ResolvedLucidConfig;
	env?: EnvironmentVariables;
	runtimeContext?: AdapterRuntimeContext;
	overrides?: LucidAdapterOverrides;
	defaults?: LucidAdapterDefaults;
};

/** Initialized adapter instances with their shared lifecycle. */
export type LucidAdapters = {
	instances: LucidAdapterInstances;
	/** Destroys every initialized adapter. Safe to call more than once. */
	destroy(): Promise<void>;
};

/**
 * Initializes configured adapters and supplied overrides. The returned object
 * owns every adapter until `destroy` is called.
 */
const createLucidAdapters = async (
	options: CreateLucidAdaptersOptions,
): Promise<LucidAdapters> => {
	let queue: QueueAdapterInstance | undefined;
	let kv: KvAdapterInstance | undefined;
	let mediaStorage: ResolvedMediaStorageAdapter[] | undefined;
	let mediaDelivery: MediaDeliveryAdapterInstance | undefined;
	let cdn: CdnAdapterInstance | null | undefined;
	let email: EmailAdapterInstance | undefined;
	let captcha: CaptchaAdapterInstance | null | undefined;
	const lifecycleOptions = {
		env: options.env,
		runtimeContext: options.runtimeContext,
	};
	const destroyInstances = () =>
		Promise.allSettled([
			destroyQueueAdapter(queue, {
				config: options.config,
				...lifecycleOptions,
			}),
			destroyKvAdapter(kv, {
				config: options.config,
				...lifecycleOptions,
			}),
			destroyMediaStorageAdapters(mediaStorage, {
				config: options.config,
				...lifecycleOptions,
			}),
			destroyEmailAdapter(email, {
				config: options.config,
				...lifecycleOptions,
			}),
			destroyMediaDeliveryAdapter(mediaDelivery, {
				config: options.config,
				...lifecycleOptions,
			}),
			destroyCdnAdapter(cdn, {
				config: options.config,
				...lifecycleOptions,
			}),
			destroyCaptchaAdapter(captcha, {
				config: options.config,
				...lifecycleOptions,
			}),
		]);

	try {
		kv = await getInitializedKvAdapter(options.config, {
			...lifecycleOptions,
			adapter: options.overrides?.kv,
		});
		queue = await getInitializedQueueAdapter(options.config, {
			...lifecycleOptions,
			adapter: options.overrides?.queue,
		});
		mediaStorage = await getInitializedMediaStorageAdapters(options.config, {
			...lifecycleOptions,
			adapters: options.overrides?.mediaStorage,
		});
		email = await getInitializedEmailAdapter(options.config, {
			...lifecycleOptions,
			adapter: options.overrides?.email,
		});
		mediaDelivery = await getInitializedMediaDeliveryAdapter(options.config, {
			...lifecycleOptions,
			adapter: options.overrides?.mediaDelivery,
		});
		cdn = await getInitializedCdnAdapter(options.config, {
			...lifecycleOptions,
			...(Object.hasOwn(options.overrides ?? {}, "cdn")
				? { adapter: options.overrides?.cdn }
				: {}),
		});
		captcha = await getInitializedCaptchaAdapter(options.config, {
			...lifecycleOptions,
			...(Object.hasOwn(options.overrides ?? {}, "captcha")
				? { adapter: options.overrides?.captcha }
				: {}),
		});
	} catch (error) {
		await destroyInstances();
		throw error;
	}

	if (!queue || !kv || !mediaStorage || !mediaDelivery || !email) {
		await destroyInstances();
		throw new LucidError({
			message: "Lucid could not initialize its adapters.",
		});
	}

	let destroyPromise: Promise<void> | undefined;
	return {
		instances: {
			queue,
			kv,
			mediaStorage,
			mediaDelivery: combineMediaDelivery(
				mediaDelivery,
				mediaStorage,
				cdn?.url,
			),
			email,
			captcha: captcha ?? null,
			cdn: cdn ?? null,
			agentRunner: Object.hasOwn(options.overrides ?? {}, "agentRunner")
				? (options.overrides?.agentRunner ?? null)
				: (options.defaults?.agentRunner ?? null),
		},
		destroy: () => {
			destroyPromise ??= destroyInstances().then(() => undefined);
			return destroyPromise;
		},
	};
};

export default createLucidAdapters;
