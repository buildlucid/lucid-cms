/** An address with its display name, or a bare address. */
type ParsedAddress = string | { email: string; name: string };

const parseAddress = (value: string): ParsedAddress => {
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

/** Splits an address list on commas outside quoted names and angle brackets. */
const parseAddressList = (value: string): ParsedAddress[] => {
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
