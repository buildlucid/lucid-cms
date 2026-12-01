import type { UiHydrate } from "@lucidcms/site/ui";
import { createComponent, hydrate, render as renderInto } from "@solidjs/web";
import { type Component, Loading } from "solid-js";

/** Hydrates Solid inside Loading to match the server, preserving slot elements, or renders for `client: "only"`. */
const hydrateComponent: UiHydrate<Component<Record<string, unknown>>> = (
	element,
	component,
	props,
	slots,
	{ id, render },
) => {
	const { default: children, ...named } = slots;
	const app = () =>
		createComponent(Loading, {
			get children() {
				return createComponent(component, {
					...props,
					...named,
					...(children && { children }),
				});
			},
		});
	if (render) return renderInto(app, element);
	return hydrate(app, element, { renderId: id });
};

export default hydrateComponent;
