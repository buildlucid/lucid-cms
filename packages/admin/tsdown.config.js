import { defineConfig } from "tsdown";

export default defineConfig((options) => {
	//* Watch mode emits declarations with code to catch changes to inlined types.
	const watch = Boolean(options.watch);

	return [
		//* Share one declarations build so core source is loaded once.
		{
			entry: {
				"browser/components": "src/exports/components.ts",
				"browser/hooks": "src/exports/hooks.ts",
				"browser/services": "src/exports/services.ts",
				"browser/utils": "src/exports/utils.ts",
				"types/types": "src/exports/types.ts",
				...(watch
					? {}
					: {
							"build/index": "src/exports/build.ts",
							"config/config": "src/exports/config.ts",
						}),
			},
			outDir: "dist",
			format: "esm",
			dts: { emitDtsOnly: true },
			clean: true,
		},
		...["page", "toolbar"].map((script) => ({
			entry: { [script]: `src/preview/${script}/index.ts` },
			outDir: "dist/preview",
			format: "iife",
			platform: "browser",
			target: "es2022",
			minify: true,
			//* Bundle dependencies for standalone preview scripts.
			deps: { alwaysBundle: () => true },
			dts: false,
			clean: false,
		})),
		{
			entry: { index: "src/exports/build.ts" },
			outDir: "dist/build",
			format: "esm",
			platform: "node",
			dts: watch,
			clean: false,
		},
		{
			entry: { config: "src/exports/config.ts" },
			outDir: "dist/config",
			format: "esm",
			dts: watch,
			clean: false,
		},
		{
			entry: {
				conditions:
					"../core/src/libs/collection/custom-fields/conditions/index.ts",
				capabilities:
					"../core/src/libs/collection/custom-fields/capabilities.ts",
				"match-permissions": "../core/src/libs/permission/match-permissions.ts",
				"ai-feature-access": "../core/src/libs/config/ai-feature-access.ts",
			},
			outDir: "dist/shared",
			format: "esm",
			platform: "browser",
			dts: false,
			clean: false,
		},
	];
});
