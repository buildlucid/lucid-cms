import type { AgentRoutine } from "@types";
import { type Component, createMemo } from "solid-js";
import AgentMarkdown from "@/components/AgentMarkdown/AgentMarkdown";
import DetailsList from "@/components/DetailsList/DetailsList";
import SectionHeading from "@/components/SectionHeading/SectionHeading";
import api from "@/services/api";
import T, { translateAdminCopy } from "@/translations";
import { conversationModeLabels, getAgentLabel } from "@/utils/agent-access";
import { findModel } from "@/utils/agent-models";
import { describeTriggers } from "@/utils/agent-routine-events";
import helpers from "@/utils/helpers";

/** Read-only routine settings shown in place of the editable form. */
const AgentRoutineDetails: Component<{ routine: AgentRoutine }> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const models = api.agent.useGetModels({
		agentKey: () => props.routine.agentKey,
		routineId: () => props.routine.id,
	});

	// ----------------------------------------
	// Memos
	const model = createMemo(() => {
		const catalog = models.isSuccess ? models.data.data : undefined;
		const modelId =
			props.routine.modelSelection?.modelId ?? catalog?.default.modelId;
		return findModel(catalog, modelId)?.name ?? modelId;
	});

	// ----------------------------------------
	// Render
	return (
		<>
			<DetailsList
				layout="columns"
				items={[
					{
						label: T()("common.name"),
						value: translateAdminCopy(props.routine.label),
					},
					{
						label: T()("agent.routine.owner"),
						value: props.routine.owner
							? helpers.formatUserName(props.routine.owner, "name")
							: "",
						show: props.routine.owner !== null,
					},
					{
						label: T()("agent.select.label"),
						value: getAgentLabel(props.routine.agentKey),
					},
					{
						label: T()("agent.models.label"),
						value: model() ?? T()("agent.models.default.plain"),
					},
					{
						label: T()("agent.routine.conversation.label"),
						value: T()(conversationModeLabels[props.routine.conversationMode]),
					},
					{
						label: T()("agent.routine.triggers"),
						value: describeTriggers(props.routine),
						wrap: true,
					},
				]}
			/>
			<div>
				<SectionHeading title={T()("agent.routine.instructions")} level={3} />
				<div class="mb-3 rounded-md border border-border bg-card p-4 last:mb-0">
					{/* matches the instructions editor, so code and admin routines read the same */}
					<AgentMarkdown
						text={props.routine.instructions}
						class="agent-markdown-compact"
					/>
				</div>
			</div>
		</>
	);
};

export default AgentRoutineDetails;
