import { expect, test } from "vitest";
import deriveSecrets from "./derive-secrets.js";

test("derives stable internal secrets from a root secret", () => {
	const rootSecret = "a".repeat(64);
	const secrets = deriveSecrets(rootSecret);

	expect(secrets).toEqual(deriveSecrets(rootSecret));
	expect(Object.values(secrets)).toHaveLength(4);
	expect(new Set(Object.values(secrets)).size).toBe(4);
	for (const secret of Object.values(secrets)) {
		expect(secret).toHaveLength(64);
	}
});
