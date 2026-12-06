import type { EmailDeliveryStatus, SentEmailRecipient } from "@types";
import DOMPurify from "dompurify";
import type { PillVariant } from "@/components/Pill/Pill";

export const emailStatusPills: Record<EmailDeliveryStatus, PillVariant> = {
	sent: "success-subtle",
	delivered: "success-subtle",
	opened: "success-subtle",
	clicked: "success-subtle",
	failed: "danger-subtle",
	bounced: "danger-subtle",
	complained: "danger-subtle",
	delayed: "outline",
	scheduled: "outline",
};

/** Joins recipient addresses for display. */
export const formatEmailRecipients = (
	recipients: Pick<SentEmailRecipient, "address">[] | undefined,
) => recipients?.map((recipient) => recipient.address).join(", ") ?? "";

export type EmailColorScheme = "light" | "dark";

const PREVIEW_DISABLE_LINKS_STYLE =
	"<style>a,area{pointer-events:none!important;cursor:default!important;}</style>";

const stripPreviewScripts = (html: string) =>
	html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");

const disablePreviewLinkInteractions = (html: string) => {
	if (!html) return html;

	if (/<\/head>/i.test(html)) {
		return html.replace(/<\/head>/i, `${PREVIEW_DISABLE_LINKS_STYLE}</head>`);
	}

	return `${PREVIEW_DISABLE_LINKS_STYLE}${html}`;
};

/** Pins `prefers-color-scheme` queries to the preview setting. */
const pinColorScheme = (html: string, colorScheme: EmailColorScheme) =>
	html.replace(
		/\(\s*prefers-color-scheme\s*:\s*(light|dark)\s*\)/gi,
		(_, scheme: string) =>
			scheme.toLowerCase() === colorScheme
				? "(min-width: 0px)"
				: "(max-width: 0px)",
	);

const sanitizeEmailHtml = (unsafeHtml: string) => {
	try {
		const sanitized = DOMPurify.sanitize(
			stripPreviewScripts(unsafeHtml || ""),
			{
				WHOLE_DOCUMENT: true,
				FORBID_TAGS: [
					"script",
					"noscript",
					"iframe",
					"frame",
					"frameset",
					"object",
					"embed",
					"base",
					"meta",
				],
				FORBID_ATTR: ["srcdoc", "sandbox"],
			},
		);

		return disablePreviewLinkInteractions(sanitized);
	} catch {
		return disablePreviewLinkInteractions(
			stripPreviewScripts(unsafeHtml || ""),
		);
	}
};

/**
 * Sanitizes email HTML for a sandboxed preview, disables links and applies the chosen scheme.
 */
export const buildSafeEmailHtml = (
	unsafeHtml: string,
	colorScheme: EmailColorScheme,
) => {
	if (typeof window === "undefined") return "";

	return pinColorScheme(sanitizeEmailHtml(unsafeHtml), colorScheme);
};
