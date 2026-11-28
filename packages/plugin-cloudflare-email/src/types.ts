export type PluginOptions = {
	/** Binding name. Defaults to `LUCID_EMAIL`. */
	binding?: string;
	/** Allowed sender addresses, such as `email.from`. */
	allowedSenderAddresses?: string[];
	/** Records delivery events from a queue. Defaults to `<worker name>-lucid-email-events`. */
	events?: true | { queueName?: string };
};
