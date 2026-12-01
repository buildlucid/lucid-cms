import {
	type UseExtensionTranslation,
	useTranslation as useAdminTranslation,
} from "../hooks/useTranslation/useTranslation.js";
export { Permissions } from "../constants/permissions.js";
export { useAdminConfig } from "../hooks/useAdminConfig/useAdminConfig.js";
export { useDocumentEditor } from "../hooks/useDocumentEditor/useDocumentEditor.js";
export { useDocumentPreview } from "../hooks/useDocumentPreview/useDocumentPreview.js";
export { usePageTitle } from "../hooks/usePageTitle/usePageTitle.js";
export { usePermissions } from "../hooks/usePermissions/usePermissions.js";
export { useMutation } from "../hooks/useMutation/useMutation.js";
export { useQuery } from "../hooks/useQuery/useQuery.js";
export * from "../hooks/useQueryState/useQueryState.js";
export { default as useQueryState } from "../hooks/useQueryState/useQueryState.js";
export { useSession } from "../hooks/useSession/useSession.js";
export { useSiteUrl } from "../hooks/useSiteUrl/useSiteUrl.js";
export {
	type TableRowId,
	type TableSelection,
	useTableSelection,
} from "../hooks/useTableSelection/useTableSelection.js";
export type {
	ExtensionTranslationKey as TranslationKey,
	TranslationRegistry,
} from "../hooks/useTranslation/useTranslation.js";
export const useTranslation: UseExtensionTranslation = useAdminTranslation;
