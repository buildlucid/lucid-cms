import {
	type Accessor,
	type Component,
	createEffect,
	createMemo,
	createSignal,
} from "solid-js";
import Button from "@/components/Button/Button";
import ErrorMessage from "@/components/ErrorMessage/ErrorMessage";
import Input from "@/components/Input/Input";
import Modal from "@/components/Modal/Modal";
import Select from "@/components/Select/Select";
import api from "@/services/api";
import T from "@/translations";
import { getBodyError } from "@/utils/error-helpers";

const CreateMediaFolderModal: Component<{
	state: {
		open: boolean;
		setOpen: (_state: boolean) => void;
		parentFolderId: Accessor<number | string | undefined>;
	};
}> = (props) => {
	// -----------------------------
	// State
	const [getTitle, setTitle] = createSignal<string>("");
	const [getSelectedParentId, setSelectedParentId] = createSignal<
		number | null | undefined
	>(undefined);

	// -----------------------------
	// Mutations
	const createFolder = api.mediaFolders.useCreateSingle({
		onSuccess: () => {
			props.state.setOpen(false);
		},
	});

	// ----------------------------------------
	// Queries
	const foldersHierarchy = api.mediaFolders.useGetHierarchy({
		queryParams: {},
	});

	// -----------------------------
	// Memos
	const resolveParentFolderId = createMemo(() => {
		const parent = props.state.parentFolderId();
		if (parent === "") return null;
		return typeof parent === "string" ? Number.parseInt(parent, 10) : parent;
	});

	const folderOptions = createMemo(() => {
		const folders = foldersHierarchy.data?.data || [];
		const sorted = folders
			.slice()
			.sort((a, b) => (a.meta?.order ?? 0) - (b.meta?.order ?? 0))
			.map((f) => {
				let label = f.meta?.label ?? f.title;
				if (f.meta?.level && f.meta?.level > 0) label = `| ${label}`;
				return { value: f.id, label: label };
			});

		return [{ value: undefined, label: T()("media.folders.none") }, ...sorted];
	});

	// ----------------------------------------
	// Effects
	createEffect(
		() =>
			props.state.open ? { parentId: resolveParentFolderId() } : undefined,
		(opened) => {
			if (opened) {
				setSelectedParentId(opened.parentId);
				return;
			}
			createFolder.reset();
			setTitle("");
			setSelectedParentId(undefined);
		},
	);

	// -----------------------------
	// Render
	return (
		<Modal.Root open={props.state.open} onOpenChange={props.state.setOpen}>
			<form
				class="w-full"
				onSubmit={(e) => {
					e.preventDefault();
					createFolder.action.mutate({
						title: getTitle(),
						parentFolderId: getSelectedParentId() ?? null,
					});
				}}
			>
				<Modal.Header>
					<Modal.Title>{T()("panels.media.folders.create.title")}</Modal.Title>
				</Modal.Header>
				<Modal.Body class="flex flex-col gap-3">
					<Input
						id="title"
						value={getTitle()}
						onChange={setTitle}
						name={"title"}
						type="text"
						required={true}
						label={T()("common.title")}
						errors={getBodyError("title", createFolder.errors)}
					/>
					<Select
						id="parent-folder"
						value={getSelectedParentId() ?? undefined}
						onChange={(val) => {
							const id =
								typeof val === "string"
									? Number.parseInt(val, 10)
									: (val as number | undefined);
							setSelectedParentId(id ?? null);
						}}
						name={"parent-folder"}
						options={folderOptions()}
						label={T()("common.folder")}
					/>
				</Modal.Body>
				<Modal.Footer>
					<div class="min-w-0">
						<ErrorMessage
							theme="basic"
							message={createFolder.errors()?.message}
						/>
						<ErrorMessage
							theme="basic"
							message={
								foldersHierarchy.isError
									? T()("errors.generic.message")
									: undefined
							}
						/>
					</div>
					<Modal.Actions>
						<Button
							type="button"
							variant="outline"
							size="md"
							onClick={() => props.state.setOpen(false)}
							disabled={createFolder.action.isPending}
						>
							{T()("common.cancel")}
						</Button>
						<Button
							type="submit"
							variant="primary"
							size="md"
							loading={createFolder.action.isPending}
							disabled={foldersHierarchy.isLoading}
						>
							{T()("common.create")}
						</Button>
					</Modal.Actions>
				</Modal.Footer>
			</form>
		</Modal.Root>
	);
};

export default CreateMediaFolderModal;
