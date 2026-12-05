import type { LucidDatabase } from "../db/client/index.js";
import { localesTable } from "../db/tables/locales.js";
import StaticRepository from "./parents/static-repository.js";

export default class LocalesRepository extends StaticRepository<"lucid_locales"> {
	constructor(db: LucidDatabase) {
		super(db, localesTable);
	}
	/** Locks a locale against concurrent restore and purge. SQLite serialises writes without row locks. */
	async lockForUpdate(props: { code: string }) {
		if (!this.dbAdapter.supports("sharedRowLocks")) {
			return { error: undefined, data: undefined };
		}

		const query = this.db
			.selectFrom("lucid_locales")
			.select("code")
			.where("code", "=", props.code)
			.forUpdate();

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "lockForUpdate",
		});
		if (exec.response.error) return exec.response;

		return { error: undefined, data: undefined };
	}
}
