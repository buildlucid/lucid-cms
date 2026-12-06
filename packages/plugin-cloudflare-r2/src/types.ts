/// <reference types="@cloudflare/workers-types" />

/** S3 HTTP access used alongside the R2 binding. */
export type HttpOptions = {
	/** R2's S3 API endpoint, such as `https://<account-id>.r2.cloudflarestorage.com`. */
	endpoint: string;
	/** Bucket name used to store media. */
	bucket: string;
	/** R2 API token access key ID with permission to read and write this bucket. */
	accessKeyId: string;
	/** R2 API token secret access key. Keep it in server environment variables. */
	secretAccessKey: string;
	/** Session token for temporary credentials. */
	sessionToken?: string;
};

/** R2 bucket bindings, optional HTTP credentials and upload metadata. */
export type PluginOptions = {
	/**
	 * Cloudflare R2 binding name. Defaults to "LUCID_MEDIA_BUCKET".
	 */
	binding?: string;
	/** R2 bucket name, defaulting to one generated from the worker and binding. */
	bucketName?: string;
	/** HTTP credentials for operations that need signed S3 requests. */
	http?: HttpOptions;
	/** Metadata and storage class applied to uploaded objects. */
	upload?: {
		/** Response metadata stored with each object. */
		httpMetadata?: Pick<
			R2HTTPMetadata,
			| "cacheControl"
			| "contentDisposition"
			| "contentEncoding"
			| "contentLanguage"
		>;
		/** Application metadata stored with each object. */
		customMetadata?: Record<string, string>;
		/** R2 storage class for uploads. */
		storageClass?: string;
	};
};
