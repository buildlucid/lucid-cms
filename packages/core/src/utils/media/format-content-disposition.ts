/**
 * Formats a Content-Disposition value with an ASCII `filename` and the full name as UTF-8
 * `filename*`, so a name in any language is still a valid header.
 */
const formatContentDisposition = (
	type: "inline" | "attachment",
	fileName: string,
) => {
	const ascii = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "");
	const encoded = encodeURIComponent(fileName).replace(
		/['()*]/g,
		(char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
	);
	return `${type}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
};

export default formatContentDisposition;
