import { ESSENTIAL_CATEGORY } from "../../constants.js";
import escapeHtml from "../../shared/escape-html.js";
import writeAttributes, {
	type HtmlAttributes,
} from "../../shared/write-attributes.js";
import type { CookieCategory } from "../../types.js";
import {
	actionLabels,
	type PreviewAction,
	type PreviewSettings,
} from "./read-preview-settings.js";

const paragraph = (text: string, attributes: HtmlAttributes = {}) =>
	text ? `<p${writeAttributes(attributes)}>${escapeHtml(text)}</p>` : "";

/** Essential categories are always on, so they show a label where others show a checkbox. */
const renderCategory = (
	category: CookieCategory,
	{ settings, marks }: PreviewSettings,
) => {
	const id = `cookie-category-${category.key}`;
	const title =
		category.key === ESSENTIAL_CATEGORY
			? `<span${writeAttributes(marks.categoryLabel(category))}>${escapeHtml(category.label)}</span> <span${writeAttributes({ "data-essential": true, ...marks.essential })}>${escapeHtml(settings.policy.essentialLabel)}</span>`
			: `<input${writeAttributes({ id, type: "checkbox" })}> <label${writeAttributes({ for: id, ...marks.categoryLabel(category) })}>${escapeHtml(category.label)}</label>`;
	const cookies =
		category.cookies.length > 0
			? `<ul data-cookies>${category.cookies
					.map(
						(cookie) =>
							`<li${writeAttributes(marks.cookie(cookie))}><strong>${escapeHtml(cookie.name)}</strong>${paragraph(cookie.provider)}${paragraph(cookie.purpose)}${paragraph(cookie.duration)}</li>`,
					)
					.join("")}</ul>`
			: "";

	return `<li${writeAttributes({ "data-category": true, ...marks.category(category) })}>${title}${paragraph(category.description, marks.categoryDescription(category))}${cookies}</li>`;
};

/**
 * Renders the banner, preferences and reopen button together, with captions and edit markers for
 * the builder.
 */
const renderPreviewController = (
	preview: PreviewSettings,
	captions: { banner: string; details: string; trigger: string },
) => {
	const { policy } = preview.settings;
	const { marks } = preview;

	const button = (action: PreviewAction) =>
		`<button${writeAttributes({ type: "button", "data-action": action, ...marks.action(action) })}>${escapeHtml(policy[actionLabels[action]])}</button>`;
	const actions = (buttons: PreviewAction[]) =>
		`<div data-actions>${buttons.map(button).join("")}</div>`;
	const policyLink = policy.policyUrl
		? `<a${writeAttributes({ href: policy.policyUrl, ...marks.policyLink })}>${escapeHtml(policy.policyLabel)}</a>`
		: "";
	const categories =
		policy.categories.length > 0
			? `<ul data-categories>${policy.categories.map((category) => renderCategory(category, preview)).join("")}</ul>`
			: "";

	return `<section${writeAttributes({ "data-banner": true, "data-caption": captions.banner })}><h2${writeAttributes(marks.bannerTitle)}>${escapeHtml(policy.bannerTitle)}</h2>${paragraph(policy.bannerDescription, marks.bannerDescription)}${actions(["accept", "reject", "details"])}${policyLink}</section><dialog${writeAttributes({ "data-details": true, open: true, "data-caption": captions.details })}><h2${writeAttributes(marks.detailsTitle)}>${escapeHtml(policy.detailsTitle)}</h2>${paragraph(policy.detailsDescription, marks.detailsDescription)}${categories}${actions(["save", "dismiss"])}${policyLink}</dialog><button${writeAttributes({ type: "button", "data-trigger": true, "data-caption": captions.trigger, ...marks.trigger })}>${escapeHtml(policy.detailsLabel)}</button>`;
};

export default renderPreviewController;
