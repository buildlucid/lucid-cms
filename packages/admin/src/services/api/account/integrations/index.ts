import type { IntegrationServices } from "../../integrations";
import useCreateSingle from "./useCreateSingle";
import useDeleteSingle from "./useDeleteSingle";
import useGetAll from "./useGetAll";
import useGetScopes from "./useGetScopes";
import useGetSingle from "./useGetSingle";
import useRegenerateApiKey from "./useRegenerateApiKey";
import useUpdateSingle from "./useUpdateSingle";

const exportObject = {
	useGetAll,
	useGetScopes,
	useCreateSingle,
	useDeleteSingle,
	useRegenerateApiKey,
	useGetSingle,
	useUpdateSingle,
} satisfies IntegrationServices;

export default exportObject;
