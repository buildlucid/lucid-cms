/** Introduces the agent by its label in the default language. */
export const agentInstructions = (agent: {
	label: string;
	instructions: string;
}) =>
	[
		"## Agent",
		`You are ${agent.label}, an agent in Lucid CMS.`,
		agent.instructions,
	]
		.filter(Boolean)
		.join("\n");
