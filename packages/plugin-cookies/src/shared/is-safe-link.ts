/** An origin no website has, to read a path against. */
const PLACEHOLDER = "https://website.invalid";

/** Browsers drop control characters such as tabs from addresses, and read backslashes as slashes. */
const isUnsafeCharacter = (character: string) => {
	const code = character.charCodeAt(0);
	return code < 0x20 || code === 0x7f || character === "\\";
};

/** Allows site-relative paths and absolute HTTP(S) links. Rejects other schemes and protocol-relative paths. */
const isSafeLink = (url: string): boolean => {
	if ([...url].some(isUnsafeCharacter)) return false;

	try {
		if (url.startsWith("/")) {
			return new URL(url, PLACEHOLDER).origin === PLACEHOLDER;
		}

		const { protocol } = new URL(url);
		return protocol === "http:" || protocol === "https:";
	} catch {
		return false;
	}
};

export default isSafeLink;
