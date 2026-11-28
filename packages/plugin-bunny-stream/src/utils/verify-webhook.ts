import crypto from "node:crypto";

/**
 * Checks a webhook's `v1` `hmac-sha256` signature: lowercase hex HMAC-SHA256 of the raw body,
 * keyed with the library's read-only API key.
 */
const verifyWebhook = (props: {
	body: Uint8Array;
	signature: string | undefined;
	version: string | undefined;
	algorithm: string | undefined;
	readOnlyApiKey: string;
}) => {
	if (props.version !== "v1" || props.algorithm !== "hmac-sha256") return false;
	if (!props.signature || !/^[0-9a-f]{64}$/i.test(props.signature)) {
		return false;
	}

	const expected = crypto
		.createHmac("sha256", props.readOnlyApiKey)
		.update(props.body)
		.digest();
	return crypto.timingSafeEqual(Buffer.from(props.signature, "hex"), expected);
};

export default verifyWebhook;
