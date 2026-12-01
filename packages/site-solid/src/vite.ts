import { defineUiVite } from "@lucidcms/site/ui";
import solidPlugin from "@solidjs/vite-plugin";

/** Compiles Solid components for server rendering and client hydration. */
export default defineUiVite((files) => solidPlugin({ ssr: true, ...files }));
