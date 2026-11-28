export type PluginOptions = {
	/** Binding name. Defaults to `LUCID_EMAIL`. */
	binding?: string;
	/** Allowed sender addresses, such as `email.from`. */
	allowedSenderAddresses?: string[];
};
