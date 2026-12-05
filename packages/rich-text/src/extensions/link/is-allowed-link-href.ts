import { isAllowedUri, type LinkOptions } from "@tiptap/extension-link";

/** Checks URLs against the link extension's allowed protocols and optional custom validator. */
export const isAllowedLinkHref = (
	href: string,
	options?: Pick<LinkOptions, "isAllowedUri" | "protocols" | "defaultProtocol">,
): boolean => {
	const defaultValidate = (value: string) =>
		Boolean(isAllowedUri(value, options?.protocols));

	return options
		? options.isAllowedUri(href, {
				defaultValidate,
				protocols: options.protocols,
				defaultProtocol: options.defaultProtocol,
			})
		: defaultValidate(href);
};
