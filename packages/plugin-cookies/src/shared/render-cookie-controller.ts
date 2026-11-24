import type { CookiePolicy, CookieSettings } from "../types.js";
import {
	cookieConfigAttributes,
	ESSENTIAL_CATEGORY,
} from "./controller-config.js";
import escapeHtml from "./escape-html.js";

export type RenderCookieOptions = {
	/** Include the button visitors can use to reopen preferences from the layout. */
	trigger?: boolean;
};

type Category = CookiePolicy["categories"][number];

const button = (action: string, label: string) =>
	`<button type="button" data-cookie--action="${action}">${escapeHtml(label)}</button>`;

const paragraph = (text: string) => (text ? `<p>${escapeHtml(text)}</p>` : "");

const list = (items: string[]) =>
	items.length > 0 ? `<ul>${items.join("")}</ul>` : "";

const renderCookie = ({
	name,
	provider,
	purpose,
	duration,
}: Category["cookies"][number]) =>
	`<li><strong>${escapeHtml(name)}</strong>${paragraph(provider)}${paragraph(purpose)}${paragraph(duration)}</li>`;

/** Essential categories are always on, so they show a label where others show a checkbox. */
const renderCategory = (category: Category, policy: CookiePolicy) => {
	const key = escapeHtml(category.key);
	const label = escapeHtml(category.label);
	const title =
		category.key === ESSENTIAL_CATEGORY
			? `<span>${label}</span> <span>${escapeHtml(policy.essentialLabel)}</span>`
			: `<input id="cookie-category-${key}" type="checkbox" data-cookie--category="${key}"> <label for="cookie-category-${key}">${label}</label>`;

	return `<li data-cookie--purpose="${key}">${title}${paragraph(category.description)}${list(category.cookies.map(renderCookie))}</li>`;
};

/** Draws one unstyled controller per page. Load its behaviour from your own site module. */
const renderCookieController = (
	settings: CookieSettings,
	options: RenderCookieOptions = {},
) => {
	const { policy } = settings;
	const policyLink = policy.policyUrl
		? `<a href="${escapeHtml(policy.policyUrl)}">${escapeHtml(policy.policyLabel)}</a>`
		: "";
	const categories = policy.categories.map((category) =>
		renderCategory(category, policy),
	);

	return `<section ${cookieConfigAttributes(settings)} aria-labelledby="cookie-banner-title">
	<h2 id="cookie-banner-title">${escapeHtml(policy.bannerTitle)}</h2>
	${paragraph(policy.bannerDescription)}
	${button("accept", policy.acceptLabel)}
	${button("reject", policy.rejectLabel)}
	${button("details", policy.detailsLabel)}
	${policyLink}
</section>
<dialog data-cookie--details="false" aria-labelledby="cookie-details-title" hidden>
	<h2 id="cookie-details-title">${escapeHtml(policy.detailsTitle)}</h2>
	${paragraph(policy.detailsDescription)}
	${list(categories)}
	${button("save", policy.saveLabel)}
	${button("dismiss", policy.closeLabel)}
	${policyLink}
</dialog>
${options.trigger === false ? "" : button("details", policy.detailsLabel)}`;
};

export default renderCookieController;
