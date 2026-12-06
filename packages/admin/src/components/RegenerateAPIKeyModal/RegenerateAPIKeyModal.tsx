import type { Accessor, Component } from "solid-js";
import Modal from "@/components/Modal/Modal";
import type { IntegrationServices } from "@/services/api/integrations";
import T from "@/translations";

interface RegenerateApiKeyProps {
	id: Accessor<number | undefined> | number | undefined;
	services: IntegrationServices;
	state: {
		open: boolean;
		setOpen: (_open: boolean) => void;
	};
	callbacks?: {
		onSuccess?: (apiKey: string) => void;
	};
}

const RegenerateApiKeyModal: Component<RegenerateApiKeyProps> = (props) => {
	// ----------------------------------------
	// Mutations
	const regenerateApiKey = props.services.useRegenerateApiKey({
		onSuccess: (data) => {
			props.state.setOpen(false);
			if (props.callbacks?.onSuccess)
				props.callbacks.onSuccess(data.data.apiKey);
		},
	});

	// ----------------------------------------
	// Render
	return (
		<Modal.Confirm
			open={props.state.open}
			onOpenChange={props.state.setOpen}
			title={T()("modals.integrations.api.keys.regenerate.title")}
			description={T()("modals.integrations.api.keys.regenerate.description")}
			confirmVariant="primary"
			loading={regenerateApiKey.action.isPending}
			error={regenerateApiKey.errors()?.message}
			onConfirm={() => {
				const id = typeof props.id === "function" ? props.id() : props.id;
				if (!id) return console.error("No id provided");
				regenerateApiKey.action.mutate({
					id: id,
				});
			}}
			onCancel={() => {
				props.state.setOpen(false);
				regenerateApiKey.reset();
			}}
		/>
	);
};

export default RegenerateApiKeyModal;
