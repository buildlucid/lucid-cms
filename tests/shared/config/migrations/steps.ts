import type { LucidConfig } from "@lucidcms/core/types";
import cdnPlugin from "../cdn/plugin.ts";
import seedsPlugin from "../seeds/plugin.ts";
import {
	badlyNamedSeed,
	duplicateSeed,
	failingSeeds,
	workingSeeds,
} from "../seeds/seeds.ts";
import videoStoragePlugin from "../video-storage/plugin.ts";
import {
	ARTICLE_KEY,
	addedArticle,
	baseArticle,
	defaultsArticle,
	removedArticle,
	retypedArticle,
} from "./collections/article.ts";
import EverythingCollection from "./collections/everything.ts";
import largeModel from "./collections/large.ts";
import { createNotesMigration, EXTERNAL_TABLES } from "./external/notes.ts";
import notesPlugin from "./external/plugin.ts";

/** What a step adds to a setup's config. Steps only add, so the shared content model stays as it is. */
export type SchemaStep = Pick<
	LucidConfig,
	"collections" | "migrations" | "plugins" | "seeds" | "sources"
>;

export const INLINE_MIGRATION = "1790000000001-harness-inline-notes";
export const FAILING_MIGRATION = "1790000000004-harness-failing-notes";

const articleTable = `lucid_document__${ARTICLE_KEY}`;

/** Seeds from each place a project can register them: the config, a plugin and a folder. */
const seedsStep = {
	plugins: [seedsPlugin(undefined)],
	seeds: workingSeeds,
	sources: { seeds: ["../../shared/config/seeds/files"] },
} satisfies SchemaStep;

/**
 * Named config versions for migration and seed tests. `HARNESS_SCHEMA_STEP` selects the same version for
 * the CLI, in-process CMS and built server.
 */
const steps = {
	"article/base": { collections: [baseArticle] },
	"article/added": { collections: [addedArticle] },
	"article/removed": { collections: [removedArticle] },
	"article/retyped": { collections: [retypedArticle] },
	"article/defaults": { collections: [defaultsArticle] },
	/** The article with a second collection, which migrates after it. */
	"article/with-everything": {
		collections: [baseArticle, EverythingCollection],
	},
	everything: { collections: [EverythingCollection] },
	/** One migration from each place a project can register them: the config, a plugin and a folder. */
	external: {
		collections: [baseArticle],
		migrations: [
			{
				name: INLINE_MIGRATION,
				migration: createNotesMigration({
					table: EXTERNAL_TABLES.inline,
					references: articleTable,
				}),
			},
		],
		plugins: [notesPlugin(undefined)],
		sources: {
			//* relative to a setup's folder, as a URL from this module would not survive being bundled into a Worker
			migrations: ["../../shared/config/migrations/external/files"],
		},
	},
	"external/failing": {
		collections: [baseArticle],
		migrations: [
			{
				name: FAILING_MIGRATION,
				migration: createNotesMigration({
					table: EXTERNAL_TABLES.failing,
					references: articleTable,
					fails: true,
				}),
			},
		],
	},
	/** The failing migration with its bug fixed, under the same name. */
	"external/fixed": {
		collections: [baseArticle],
		migrations: [
			{
				name: FAILING_MIGRATION,
				migration: createNotesMigration({
					table: EXTERNAL_TABLES.failing,
					references: articleTable,
				}),
			},
		],
	},
	/** A second storage adapter that stores videos, with a seed that stores an image and a video. */
	"media/video-storage": { plugins: [videoStoragePlugin(undefined)] },
	/** A CDN in front of the CMS that shows each response's tags and records its purges. */
	"media/cdn": { plugins: [cdnPlugin(undefined)] },
	large: { collections: largeModel() },
	"large/changed": { collections: largeModel({ extraField: true }) },
	seeds: seedsStep,
	"seeds/failing": {
		...seedsStep,
		seeds: [...workingSeeds, ...failingSeeds],
	},
	/** The seeds with a collection the database has not been migrated for. */
	"seeds/article": { ...seedsStep, collections: [baseArticle] },
	"seeds/duplicate": { ...seedsStep, seeds: [...workingSeeds, duplicateSeed] },
	"seeds/invalid-name": {
		...seedsStep,
		seeds: [...workingSeeds, badlyNamedSeed],
	},
	"seeds/invalid-file": {
		...seedsStep,
		sources: { seeds: ["../../shared/config/seeds/invalid"] },
	},
} satisfies Record<string, SchemaStep>;

export type SchemaStepKey = keyof typeof steps;

export default steps;
