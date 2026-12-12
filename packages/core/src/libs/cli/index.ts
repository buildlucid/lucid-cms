#!/usr/bin/env node
import { Command } from "commander";
import packageJson from "../../../package.json" with { type: "json" };
import cliLogger from "./logger.js";
import { remoteOptionDescription } from "./services/remote-option.js";

/** Loads command dependencies only when the command runs. */
const lazy =
	<Args extends unknown[]>(load: () => Promise<(...args: Args) => unknown>) =>
	async (...args: Args) => {
		const action = await load();
		await action(...args);
	};

// TODO: split this into 3 seperate exports and scripts, one for node, one for bun, one for deno. lucidcms:node, lucidcms:bun, lucidcms:deno
const program = new Command();

program
	.name("lucidcms")
	.description("Lucid CMS CLI")
	.version(packageJson.version);

program
	.command("dev")
	.description("Start development server")
	.option("--no-clear-screen", "Preserve terminal output when restarting")
	.option(
		"-w, --watch <path>",
		"Also restart the server when files under this path change",
	)
	.option("--remote", remoteOptionDescription)
	.option(
		"--tunnel",
		"Share the development server at a temporary public URL where supported, such as a Cloudflare Quick Tunnel",
	)
	.action(lazy(async () => (await import("./commands/dev.js")).default));

program
	.command("preview")
	.description("Build the application and preview the build locally")
	.action(lazy(async () => (await import("./commands/preview.js")).default));

program
	.command("build")
	.description("Build for production")
	.option("--silent", "Suppress all logging output")
	.action(lazy(async () => (await import("./commands/build.js")).default));

program
	.command("typegen")
	.description("Generate Lucid type files")
	.action(lazy(async () => (await import("./commands/typegen.js")).default));

program
	.command("migrate")
	.description("Run database migrations (also runs sync as a side effect)")
	.option("-y, --yes", "Accept warning-level migrations without prompting")
	.option(
		"--allow-destructive",
		"Run destructive collection migrations without prompting. Existing data may be permanently lost.",
	)
	.option("--remote", remoteOptionDescription)
	.action(lazy(async () => (await import("./commands/migrate.js")).default));

program
	.command("sync")
	.description(
		"Sync collections, locales and other config-defined records to the database",
	)
	.option("--remote", remoteOptionDescription)
	.action(lazy(async () => (await import("./commands/sync.js")).default));

program
	.command("migrate:status")
	.description("Show pending migrations and migration history health")
	.option(
		"--check",
		"Exit with a non-zero code when migrations are pending or history is unhealthy",
	)
	.option("--remote", remoteOptionDescription)
	.action(
		lazy(async () => (await import("./commands/migrate-status.js")).default),
	);

program
	.command("migrate:rollback")
	.description("Rollback the last database migration")
	.option("-s, --steps <number>", "Number of migrations to rollback", "1")
	.option("-y, --yes", "Skip the confirmation prompt")
	.option("--remote", remoteOptionDescription)
	.action(
		lazy(async () => (await import("./commands/migrate-rollback.js")).default),
	);

program
	.command("migrate:reset")
	.description("Drop all database tables")
	.option("-y, --yes", "Skip the confirmation prompt")
	.option("--remote", remoteOptionDescription)
	.action(
		lazy(async () => (await import("./commands/migrate-reset.js")).default),
	);

program
	.command("migrate:new <name>")
	.description("Create a new timestamped migration file")
	.action(
		lazy(async () => (await import("./commands/migrate-new.js")).default),
	);

program
	.command("migrate:fresh")
	.description("Drop all tables and re-run all migrations")
	.option("-y, --yes", "Skip the confirmation prompt")
	.option("--remote", remoteOptionDescription)
	.action(
		lazy(async () => (await import("./commands/migrate-fresh.js")).default),
	);

program
	.command("seed [key]")
	.description("Run a registered data seed")
	.option("--all", "Run all registered seeds")
	.option("--remote", remoteOptionDescription)
	.action(lazy(async () => (await import("./commands/seed.js")).default));

program
	.command("seed:list")
	.description("List registered data seeds")
	.option("--remote", remoteOptionDescription)
	.action(
		lazy(async () => (await import("./commands/seed.js")).seedListCommand),
	);

program
	.command("seed:new <key>")
	.description("Create a new seed file")
	.action(lazy(async () => (await import("./commands/seed-new.js")).default));

program
	.command("jobs:run [job-or-schedule]")
	.description(
		"Run a registered job schedule now, picked from a list in a terminal when omitted",
	)
	.option("--remote", remoteOptionDescription)
	.action(
		lazy(async () => (await import("./commands/job-scheduler.js")).default),
	);

program
	.command("kv:clear")
	.description(
		"Clear Lucid's KV store, such as cached responses and rate limits",
	)
	.option("-y, --yes", "Skip the confirmation prompt")
	.option("--remote", remoteOptionDescription)
	.action(lazy(async () => (await import("./commands/kv-clear.js")).default));

program
	.command("email:test <email>")
	.description("Send a test email through the configured email adapter")
	.option("--remote", remoteOptionDescription)
	.action(lazy(async () => (await import("./commands/email-test.js")).default));

program
	.command("storage:test")
	.description(
		"Test that the media storage adapter can write, read and delete a file",
	)
	.option("--remote", remoteOptionDescription)
	.action(
		lazy(async () => (await import("./commands/storage-test.js")).default),
	);

program
	.command("users:reset-two-factor <email>")
	.description(
		"Turn off a user's two-factor authentication, for when they've lost their app and recovery codes",
	)
	.option("-y, --yes", "Skip the confirmation prompt")
	.option("--remote", remoteOptionDescription)
	.action(
		lazy(
			async () =>
				(await import("./commands/users.js")).usersResetTwoFactorCommand,
		),
	);

program
	.command("users:reset-passkeys <email>")
	.description(
		"Remove all of a user's passkeys, for when a device is lost and nobody can reset them in the admin",
	)
	.option("-y, --yes", "Skip the confirmation prompt")
	.option("--remote", remoteOptionDescription)
	.action(
		lazy(
			async () =>
				(await import("./commands/users.js")).usersResetPasskeysCommand,
		),
	);

program
	.command("users:reset-password <email>")
	.description(
		"Give a user a temporary password, which they have to change when they next log in",
	)
	.option("-y, --yes", "Skip the confirmation prompt")
	.option("--remote", remoteOptionDescription)
	.action(
		lazy(
			async () =>
				(await import("./commands/users.js")).usersResetPasswordCommand,
		),
	);

program
	.command("users:super-admin <email>")
	.description("Make a user a super admin, for when no super admin can log in")
	.option("-y, --yes", "Skip the confirmation prompt")
	.option("--remote", remoteOptionDescription)
	.action(
		lazy(
			async () => (await import("./commands/users.js")).usersSuperAdminCommand,
		),
	);

const requested = process.argv[2];
const builtIn =
	requested !== undefined &&
	program.commands.some(
		(command) =>
			command.name() === requested || command.aliases().includes(requested),
	);

try {
	if (!builtIn) {
		const { registerPluginCommands } =
			await import("./commands/plugin-command.js");
		await registerPluginCommands(program);
	}
} catch (error) {
	if (error instanceof Error) {
		cliLogger.errorInstance(error, "Failed to load plugin commands");
	} else {
		cliLogger.error("Failed to load plugin commands", "Unknown error");
	}
	process.exit(1);
}

program.parse();
