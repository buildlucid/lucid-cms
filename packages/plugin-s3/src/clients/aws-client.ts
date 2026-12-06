import { AwsClient } from "aws4fetch";
import type { PluginOptions } from "../types/types.js";

/** Creates the request signer for one adapter instance, so each bucket signs with its own credentials. */
const createAwsClient = (options: PluginOptions) =>
	new AwsClient({
		accessKeyId: options.accessKeyId,
		secretAccessKey: options.secretAccessKey,
		sessionToken: options.sessionToken,
		region: options.region,
		service: "s3",
	});

export default createAwsClient;
