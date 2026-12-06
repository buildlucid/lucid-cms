import { clientSlot, defineUiRenderer } from "@lucidcms/site/ui";
import {
	createComponent,
	generateHydrationScript,
	renderToStream,
	ssr,
} from "@solidjs/web";
import { type Component, Loading, NoHydration } from "solid-js";

const slot = (name: string, html: string) => ssr(clientSlot(name, html));

//* Hydrated lazy components load in the browser because the site plugin supplies assets without a Solid manifest.
const noAssets = () => null;

/**
 * Waits for async data before rendering. Hydrated components get hydration keys and an
 * initialization script.
 */
export default defineUiRenderer<Component<Record<string, unknown>>>({
	render: async (component, props, slots, { id, hydrate }) => {
		const { default: children, ...named } = slots;
		const app = () =>
			createComponent(component, {
				...props,
				...Object.fromEntries(
					Object.entries(named).map(([name, html]) => [name, slot(name, html)]),
				),
				...(children !== undefined && { children: slot("default", children) }),
			});
		// Wait for all boundaries. Match the client's `Loading` wrapper to align hydration keys.
		const html = await renderToStream(
			() =>
				createComponent(Loading, {
					get children() {
						return hydrate
							? app()
							: createComponent(NoHydration, {
									get children() {
										return app();
									},
								});
					},
				}),
			{ renderId: id, noScripts: !hydrate, manifest: noAssets },
		);
		return hydrate ? generateHydrationScript() + html : html;
	},
});
