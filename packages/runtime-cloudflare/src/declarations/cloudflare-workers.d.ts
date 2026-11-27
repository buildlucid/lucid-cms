declare module "cloudflare:workers" {
	export const env: Record<string, unknown>;

	/** The Worker's Workers Cache, limited to what Lucid uses. Missing from workerd builds without it. */
	export const cache:
		| {
				purge(options: { tags: string[] }): Promise<{
					success: boolean;
					errors: Array<{ code: number; message: string }>;
				}>;
		  }
		| undefined;

	/** Extends the current Worker event until the promise settles. Missing from workerd builds without it. */
	export const waitUntil: ((promise: Promise<unknown>) => void) | undefined;

	/** The state Cloudflare passes a Durable Object, limited to what Lucid uses. */
	export type DurableObjectState = {
		storage: {
			get<T>(key: string): Promise<T | undefined>;
			put(key: string, value: unknown): Promise<void>;
			delete(key: string): Promise<boolean>;
			setAlarm(scheduledTime: number): Promise<void>;
		};
		waitUntil(promise: Promise<unknown>): void;
	};

	export abstract class DurableObject<Env = unknown> {
		protected ctx: DurableObjectState;
		protected env: Env;
		constructor(ctx: DurableObjectState, env: Env);
	}
}
