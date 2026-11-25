/** Reads the plugin emails route's response: each email's recipients as written in config. */
const parsePluginEmails = (response: unknown): { recipients: string[] } => {
	if (
		typeof response === "object" &&
		response !== null &&
		"data" in response &&
		typeof response.data === "object" &&
		response.data !== null &&
		"recipients" in response.data &&
		Array.isArray(response.data.recipients)
	) {
		return {
			recipients: response.data.recipients.filter(
				(recipient) => typeof recipient === "string",
			),
		};
	}

	throw new Error("The email recipients are missing from the response.");
};

export default parsePluginEmails;
