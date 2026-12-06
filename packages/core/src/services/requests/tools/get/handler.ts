import { generateSourceHtml } from "@lucidcms/richtext/server";
import type z from "zod";
import { formatPerson } from "../../../../libs/tools/person.js";
import type { RequestEvent } from "../../../../types/response.js";
import type { ServiceFn } from "../../../../utils/services/types.js";
import resolveActorUser from "../../../users/helpers/resolve-actor-user.js";
import getSingle from "../../get-single.js";
import getAllowedTargets from "../../helpers/get-allowed-targets.js";
import getRequestLink from "../../helpers/get-request-link.js";
import checkCollections from "../helpers/check-collections.js";
import type { RequestToolProps } from "../types.js";
import type { inputSchema, outputSchema } from "./schema.js";

/** Reads request documents, blockers and HTML comment threads, including ownership, permissions and a review token for agents. */
const getRequest: ServiceFn<
	[
		RequestToolProps & {
			input: z.output<typeof inputSchema>;
			/** The agent reading, so it sees which comments it wrote. */
			agentKey?: string;
		},
	],
	{ output: z.output<typeof outputSchema> }
> = async (context, props) => {
	const { input } = props;
	const userRes = await resolveActorUser(context, { actor: props.actor });
	if (userRes.error) return userRes;

	const requestRes = await getSingle(context, {
		id: input.requestId,
		user: userRes.data,
	});
	if (requestRes.error) return requestRes;

	const request = requestRes.data;
	const collectionsRes = checkCollections({
		collectionKeys: request.documents.map((document) => document.collectionKey),
		allowedCollectionKeys: props.allowedCollectionKeys,
	});
	if (collectionsRes.error) return collectionsRes;

	const comments = request.events.flatMap((event) =>
		event.type === "comment" ? [event] : [],
	);
	const userId = props.actor.type === "user" ? props.actor.userId : null;
	const byYou = (entry: Pick<RequestEvent, "actor" | "actorAgent">) =>
		props.agentKey !== undefined &&
		entry.actorAgent?.key === props.agentKey &&
		entry.actorAgent.system === (props.actor.type === "system") &&
		(entry.actor?.id ?? null) === userId;
	const documents = new Map(
		request.documents.map((document) => [document.id, document]),
	);

	return {
		error: undefined,
		data: {
			output: {
				data: {
					id: request.id,
					type: request.type,
					title: request.title,
					description:
						request.description && generateSourceHtml(request.description),
					status: request.status,
					approved: request.approved,
					approvals: {
						given: request.approvals.map(
							(approval) => approval.user && formatPerson(approval.user),
						),
						required: request.requiredApprovals,
					},
					createdBy: request.createdBy && formatPerson(request.createdBy),
					createdByAgent: request.createdByAgent?.label ?? null,
					reviewers: request.reviewers.map(formatPerson),
					scheduledAt: request.scheduledAt,
					failure: request.failure?.message ?? null,
					completedAt: request.completedAt,
					documents: request.documents.map((document) => {
						const collection = context.config.collections.find(
							(collection) => collection.key === document.collectionKey,
						);
						return {
							collectionKey: document.collectionKey,
							documentId: document.documentId,
							label: document.documentLabel,
							source: document.source,
							deleted: document.deleted,
							workflowStage: document.workflowStage,
							targets: document.targets.map((target) => ({
								target: target.target,
								changes: target.changed,
								changedByOthers: target.changedSinceCreation,
								acknowledged: target.acknowledged,
							})),
							allowedTargets: collection
								? getAllowedTargets({
										collection,
										type: request.type,
										source: document.source,
									})
								: [],
						};
					}),
					blockers: request.blockers.map((blocker) => {
						const document =
							blocker.requestDocumentId === undefined
								? undefined
								: documents.get(blocker.requestDocumentId);
						return {
							code: blocker.code,
							collectionKey: document?.collectionKey ?? null,
							documentId: document?.documentId ?? null,
							target: blocker.target ?? null,
							message: blocker.message ?? null,
						};
					}),
					comments: comments.map((comment) => ({
						id: comment.id,
						actor: comment.actor && formatPerson(comment.actor),
						actorAgent: comment.actorAgent?.label ?? null,
						byYou: byYou(comment),
						body: generateSourceHtml(comment.body),
						createdAt: comment.createdAt,
						resolution: comment.resolution,
						replies: comment.replies.map((reply) => ({
							id: reply.id,
							actor: reply.actor && formatPerson(reply.actor),
							actorAgent: reply.actorAgent?.label ?? null,
							byYou: byYou(reply),
							body: generateSourceHtml(reply.body),
							createdAt: reply.createdAt,
						})),
					})),
					...(input.include.includes("activity") && {
						activity: request.events.flatMap((event) => {
							if (event.type === "comment") return [];

							const {
								id: _id,
								actor,
								actorAgent,
								updatedAt: _updatedAt,
								...details
							} = event;
							return [
								{
									...details,
									...("body" in details
										? {
												body: details.body && generateSourceHtml(details.body),
											}
										: {}),
									...("reviewer" in details
										? {
												reviewer:
													details.reviewer && formatPerson(details.reviewer),
											}
										: {}),
									actor: actor && formatPerson(actor),
									actorAgent: actorAgent?.label ?? null,
								},
							];
						}),
					}),
					...(props.agentKey && {
						permissions: {
							edit: request.permissions.edit,
							close: request.permissions.close,
							complete: request.permissions.complete,
							reopen: request.permissions.reopen,
						},
						reviewToken: request.reviewToken,
					}),
					links: { request: getRequestLink(context, request.id) },
				},
			},
		},
	};
};

export default getRequest;
