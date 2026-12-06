import crypto from "node:crypto";
import type { SecretConfig } from "../../types/config.js";

const secretLabels = {
	encryption: "lucid:secrets:encryption",
	signing: "lucid:secrets:signing",
	accessToken: "lucid:secrets:access-token",
	refreshToken: "lucid:secrets:refresh-token",
} satisfies Record<keyof SecretConfig, string>;

const deriveSecret = (rootSecret: string, label: string) =>
	crypto.createHmac("sha256", rootSecret).update(label).digest("hex");

/** Derives internal secrets from the configured root secret. */
const deriveSecrets = (rootSecret: string): SecretConfig => ({
	encryption: deriveSecret(rootSecret, secretLabels.encryption),
	signing: deriveSecret(rootSecret, secretLabels.signing),
	accessToken: deriveSecret(rootSecret, secretLabels.accessToken),
	refreshToken: deriveSecret(rootSecret, secretLabels.refreshToken),
});

export default deriveSecrets;
