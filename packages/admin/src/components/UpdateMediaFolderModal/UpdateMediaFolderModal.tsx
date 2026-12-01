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

const UpdateMediaFolderModal: Component<{
	id: Accessor<number | undefined>;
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

	// ----------------------------------------
	// Queries / Mutations
	const foldersHierarchy = api.mediaFolders.useGetHierarchy({
		queryParams: {},
	});

	const updateFolder = api.mediaFolders.useUpdateSingle({
		onSuccess: () => {
			props.state.setOpen(false);
		},
	});

	// -----------------------------
	// Memos
	const folderOptions = createMemo(() => {
		const folders = foldersHierarchy.data?.data || [];
		const currentId = props.id();
		const sorted = folders
			.slice()
			.sort((a, b) => (a.meta?.order ?? 0) - (b.meta?.order ?? 0))
			.filter((f) => f.id !== currentId)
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
		() => {
			if (!props.state.open) return undefined;
			const currentId = props.id();
			const folders = foldersHierarchy.data?.data || [];
			const current = folders.find((f) => f.id === currentId);
			return {
				current: current
					? { title: current.title, parentFolderId: current.parentFolderId }
					: undefined,
			};
		},
		(opened) => {
			if (opened) {
				if (opened.current) {
					setTitle(opened.current.title);
					setSelectedParentId(opened.current.parentFolderId ?? null);
				}
				return;
			}
			updateFolder.reset();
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
					const id = props.id();
					if (!id) return;
					updateFolder.action.mutate({
						id: id,
						body: {
							title: getTitle(),
							parentFolderId: getSelectedParentId() ?? null,
						},
					});
				}}
			>
				<Modal.Header>
					<Modal.Title>{T()("panels.media.folders.update.title")}</Modal.Title>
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
						errors={getBodyError("title", updateFolder.errors)}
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
						errors={getBodyError("parentFolderId", updateFolder.errors)}
					/>
				</Modal.Body>
				<Modal.Footer>
					<div class="min-w-0">
						<ErrorMessage
							theme="basic"
							message={updateFolder.errors()?.message}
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
							disabled={updateFolder.action.isPending}
						>
							{T()("common.cancel")}
						</Button>
						<Button
							type="submit"
							variant="primary"
							size="md"
							loading={updateFolder.action.isPending}
							disabled={foldersHierarchy.isLoading}
						>
							{T()("common.update")}
						</Button>
					</Modal.Actions>
				</Modal.Footer>
			</form>
		</Modal.Root>
	);
};

export default UpdateMediaFolderModal;
