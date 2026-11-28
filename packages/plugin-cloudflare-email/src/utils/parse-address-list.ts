/** Reads one address, keeping a display name such as `"Doe, Jane" <jane@example.com>`. */
const parseAddress = (value: string): string | EmailAddress => {
	const match = /^(.*?)\s*<([^<>]+)>$/.exec(value);
	if (!match?.[2]) return value;

	const name =
		match[1]
			?.trim()
			.replace(/^"(.*)"$/, "$1")
			.replace(/\\(.)/g, "$1") ?? "";
	const email = match[2].trim();
	return name ? { email, name } : email;
};

/**
 * Splits an address list on commas outside quoted names and angle brackets.
 */
const parseAddressList = (value: string): Array<string | EmailAddress> => {
	const addresses: string[] = [];
	let current = "";
	let quoted = false;
	let escaped = false;
	let bracketed = false;

	for (const char of value) {
		if (escaped) {
			escaped = false;
		} else if (char === "\\" && quoted) {
			escaped = true;
		} else if (char === '"') {
			quoted = !quoted;
		} else if (char === "<" && !quoted) {
			bracketed = true;
		} else if (char === ">" && !quoted) {
			bracketed = false;
		} else if (char === "," && !quoted && !bracketed) {
			addresses.push(current);
			current = "";
			continue;
		}
		current += char;
	}
	addresses.push(current);

	return addresses
		.map((address) => address.trim())
		.filter(Boolean)
		.map(parseAddress);
};

export default parseAddressList;
