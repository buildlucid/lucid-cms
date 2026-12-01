import { createStore } from "solid-js";
import type {
	AiModalsStoreState,
	AnyModalState,
	ModalRegistry,
	ModalState,
	ModalType,
} from "./types";

export type {
	AiImageSource,
	MediaAltGenerationTarget,
	MediaGenerationFileMeta,
	MediaGenerationTarget,
	ModalRegistry,
	ModalState,
	ModalType,
} from "./types";

const [get, set] = createStore<AiModalsStoreState>({
	current: null,
	isLoading: false,
	isApplying: false,
});

function open<K extends ModalType>(
	type: K,
	config: {
		data: ModalRegistry[K]["data"];
	},
): void {
	set((state) => {
		state.current = {
			type,
			data: config.data,
		} as AnyModalState;
	});
}

function close(): void {
	set((state) => {
		state.current = null;
		state.isLoading = false;
		state.isApplying = false;
	});
}

function reset(): void {
	close();
}

function isOpen<K extends ModalType>(type: K): boolean {
	return get.current?.type === type;
}

function getModal<K extends ModalType>(type: K): ModalState<K> | undefined {
	if (get.current?.type === type) {
		return get.current as ModalState<K>;
	}
	return undefined;
}

function setLoading(isLoading: boolean): void {
	set((state) => {
		state.isLoading = isLoading;
	});
}

function setApplying(isApplying: boolean): void {
	set((state) => {
		state.isApplying = isApplying;
	});
}

const aiModalsStore = {
	get,
	set,
	open,
	close,
	reset,
	isOpen,
	getModal,
	setLoading,
	setApplying,
};

export default aiModalsStore;
