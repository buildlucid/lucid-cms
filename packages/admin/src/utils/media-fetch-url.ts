/**
 * Fetch Lucid media bytes from the CMS for session cookies and CORS headers.
 */
const mediaFetchUrl = (url: string) => {
	const parsed = new URL(url, window.location.href);
	if (
		parsed.origin === window.location.origin ||
		!parsed.pathname.startsWith("/cdn/")
	) {
		return url;
	}
	return `${parsed.pathname}${parsed.search}`;
};

export default mediaFetchUrl;
