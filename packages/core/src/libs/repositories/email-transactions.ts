import type { LucidDatabase } from "../db/client/index.js";
import { emailTransactionsTable } from "../db/tables/email-transactions.js";
import type { EmailDeliveryStatus } from "../email/types.js";
import StaticRepository from "./parents/static-repository.js";

export default class EmailTransactionsRepository extends StaticRepository<"lucid_email_transactions"> {
	constructor(db: LucidDatabase) {
		super(db, emailTransactionsTable);
	}
	/** Records newer events for a matching message ID. A tie can replace a deferral. */
	async recordEvent(props: {
		id: number;
		externalMessageId: string;
		status: EmailDeliveryStatus;
		message?: string | null;
		occurredAt: string;
	}) {
		const query = this.db
			.updateTable("lucid_email_transactions")
			.set({
				delivery_status: props.status,
				...(props.message !== undefined && { message: props.message }),
				last_event_at: props.occurredAt,
				updated_at: new Date().toISOString(),
			})
			.where("id", "=", props.id)
			.where("external_message_id", "=", props.externalMessageId)
			.where((eb) =>
				eb.or([
					eb("last_event_at", "is", null),
					eb("last_event_at", "<", props.occurredAt),
					...(props.status === "delayed"
						? []
						: [
								eb.and([
									eb("last_event_at", "=", props.occurredAt),
									eb("delivery_status", "=", "delayed"),
								]),
							]),
				]),
			)
			.returning("id");

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "recordEvent",
		});
		if (exec.response.error) return exec.response;

		return { error: undefined, data: exec.response.data !== undefined };
	}
}
