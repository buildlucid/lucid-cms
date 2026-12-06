/** S3-compatible bucket and signing credentials. */
export type PluginOptions = {
	/** S3-compatible API endpoint, including protocol. */
	endpoint: string;
	/** Bucket name used to store media. */
	bucket: string;
	/** Access key ID with permission to read and write this bucket. */
	accessKeyId: string;
	/** Secret access key. Keep it in server environment variables. */
	secretAccessKey: string;
	/** Session token for temporary credentials. */
	sessionToken?: string;
	/**
	 * Signing region, such as `"eu-west-2"`. Defaults to the endpoint's region on AWS and to `"auto"`
	 * on Cloudflare R2, otherwise `"us-east-1"`.
	 */
	region?: string;
};
