import { expect, test } from "vitest";
import plugin from "./plugin.js";

const getArtifacts = async (
	options: Parameters<typeof plugin>[0],
	phase: "prepare" | "build",
) =>
	(
		await plugin(options).hooks?.runtime?.({
			phase,
			env: {},
		} as never)
	)?.artifacts;

test("declares the events queue and its handler only when events are on", async () => {
	expect(
		await getArtifacts({ events: { queueName: "email-events" } }, "prepare"),
	).toEqual([
		{
			type: "cloudflare:bindings",
			custom: {
				bindings: {
					email: {},
					consumers: { LUCID_EMAIL_EVENTS: { queueName: "email-events" } },
				},
			},
		},
	]);
	expect(await getArtifacts({ events: true }, "build")).toEqual([
		{
			type: "cloudflare:worker-handler",
			custom: {
				event: "queue",
				module: "@lucidcms/cloudflare-email/worker",
				queue: "LUCID_EMAIL_EVENTS",
			},
		},
	]);
	expect(await getArtifacts({}, "build")).toEqual([]);
});
