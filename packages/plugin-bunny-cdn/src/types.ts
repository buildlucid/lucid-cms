export type PluginOptions = {
	/** The pull zone's hostname, such as `media.example.com` or `example.b-cdn.net`. Its origin is your CMS URL. */
	hostname: string;
	/** The pull zone's ID, which purges are sent to. */
	pullZoneId: string | number;
	/** Your Bunny account API key, which purges the pull zone. */
	apiKey: string;
};
