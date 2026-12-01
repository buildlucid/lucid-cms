import type { InternalCollectionDocument, Refs, RequestDetails } from "@types";
import {
	type Accessor,
	createContext,
	createMemo,
	type ParentComponent,
	useContext,
} from "solid-js";
import type { UseDocumentAutoSave } from "../useDocumentAutoSave/useDocumentAutoSave";
import { DocumentLocalizationProvider } from "../useDocumentLocalization/useDocumentLocalization";
import type { UseDocumentMutations } from "../useDocumentMutations/useDocumentMutations";
import type { UseDocumentState } from "../useDocumentState/useDocumentState";
import type { UseDocumentUIState } from "../useDocumentUIState/useDocumentUIState";
import type { UseNavigationGuard } from "../useNavigationGuard/useNavigationGuard";

export type PageBuilderStateContextValue = {
	mode: "create" | "edit";
	version: Accessor<string>;
	versionId: Accessor<number | undefined>;
	relationVersionType: Accessor<string | undefined>;
	request?: Accessor<RequestDetails | undefined>;
	disableWorkflow: Accessor<boolean>;
	documentState: UseDocumentState;
	mutations: UseDocumentMutations;
	uiState: UseDocumentUIState;
	autoSave: UseDocumentAutoSave;
	navigationGuard: UseNavigationGuard;
};

//* fields also render outside the page builder, where they read an empty state
const PageBuilderStateContext =
	createContext<Partial<PageBuilderStateContextValue> | null>(null);

export const PageBuilderStateProvider: ParentComponent<
	PageBuilderStateContextValue
> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<DocumentLocalizationProvider
			collection={props.documentState.collection}
			editableLocales={() =>
				props.version() === "proposal"
					? (props.request?.()?.locales ?? null)
					: null
			}
		>
			<PageBuilderStateContext
				value={{
					mode: props.mode,
					version: props.version,
					versionId: props.versionId,
					relationVersionType: props.relationVersionType,
					request: props.request,
					disableWorkflow: props.disableWorkflow,
					documentState: props.documentState,
					mutations: props.mutations,
					uiState: props.uiState,
					autoSave: props.autoSave,
					navigationGuard: props.navigationGuard,
				}}
			>
				{props.children}
			</PageBuilderStateContext>
		</DocumentLocalizationProvider>
	);
};

export const usePageBuilderState = () => {
	return useContext(PageBuilderStateContext) ?? {};
};

/** Gives read-only field extensions the displayed document, without access to save mutations. */
export const ReadOnlyBuilderStateProvider: ParentComponent<{
	document: Accessor<InternalCollectionDocument>;
	refs: Accessor<Refs | undefined>;
}> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const state = usePageBuilderState();
	if (!state.documentState) {
		throw new Error("Read-only documents require page builder state.");
	}

	// ----------------------------------------
	// Memos
	const documentState = {
		...state.documentState,
		document: createMemo(() => props.document()),
		refs: createMemo(() => props.refs()),
	};

	// ----------------------------------------
	// Render
	return (
		<PageBuilderStateContext
			value={{
				...state,
				documentState,
				version: () => props.document().version ?? "snapshot",
				versionId: () => props.document().versionId ?? undefined,
				relationVersionType: () =>
					props.document().version === "proposal"
						? "latest"
						: (props.document().version ?? undefined),
				mutations: undefined,
				autoSave: undefined,
				uiState: undefined,
				request: undefined,
				disableWorkflow: () => true,
			}}
		>
			{props.children}
		</PageBuilderStateContext>
	);
};
